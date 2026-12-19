-- Push notifications when others put items on the list, e.g.
--   "Kai hat 3 Artikel auf die Liste gesetzt" – "Milch, Eier, Brot"
--
-- How it works:
--   1. Each device that turns notifications on registers via save_push_subscription().
--   2. Every minute pg_cron runs private.notify_new_items_if_due(). It only does
--      something when a list has new open items and nobody added anything for
--      two minutes (so five items in a row become one notification).
--   3. Then it calls the notify-new-items Edge Function, which takes the batches
--      with claim_item_notifications() and sends the pushes.
--
-- Function and database share a random secret that is created right here in Vault
-- and never leaves the database except in that call. The Edge Function needs no
-- admin key. The project URL for the call is also read from Vault ('project_url');
-- without it nothing is sent (e.g. in local development).


create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;


-- Who put an item on the list (again), so they don't get notified about their own items.
alter table public.shopping_items
  add column listed_by uuid references auth.users (id) on delete set null;

-- Backfill without touching updated_at (the app uses it to merge changes).
alter table public.shopping_items disable trigger shopping_items_set_updated_at;
update public.shopping_items set listed_by = created_by;
alter table public.shopping_items enable trigger shopping_items_set_updated_at;

-- New items: the logged-in user, or for Alexa and the meal plan (no session) the
-- person on whose behalf they were added. Reopened items: whoever reopened them
-- (nobody for Alexa, which then shows as "new items" without a name).
create function private.set_listed_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.listed_by = coalesce(auth.uid(), new.created_by);
  elsif old.is_done and not new.is_done then
    new.listed_by = auth.uid();
  end if;
  return new;
end;
$$;

create trigger shopping_items_set_listed_by
  before insert or update of is_done on public.shopping_items
  for each row execute function private.set_listed_by();


-- Devices that want notifications. Only reachable through the functions below.
create table private.push_subscriptions (
  endpoint   text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  user_id    uuid not null references auth.users (id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) between 1 and 200),
  auth_key   text not null check (char_length(auth_key) between 1 and 100),
  language   text not null default 'de' check (language in ('de', 'en')),
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_id on private.push_subscriptions (user_id);

-- Up to when each list's new items have been announced.
create table private.list_notification_marks (
  list_id        uuid primary key references public.shopping_lists (id) on delete cascade,
  notified_until timestamptz not null
);

-- Existing items are not news.
insert into private.list_notification_marks (list_id, notified_until)
select id, now() from public.shopping_lists;

revoke all on private.push_subscriptions, private.list_notification_marks
  from public, anon, authenticated;


-- Turns notifications on for this device. A device that was used by someone else
-- before now belongs to the caller.
create function public.save_push_subscription(
  endpoint text,
  p256dh   text,
  auth_key text,
  language text default 'de'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in' using errcode = '42501';
  end if;

  insert into private.push_subscriptions (endpoint, user_id, p256dh, auth_key, language)
  values (
    save_push_subscription.endpoint,
    auth.uid(),
    save_push_subscription.p256dh,
    save_push_subscription.auth_key,
    case when save_push_subscription.language = 'en' then 'en' else 'de' end
  )
  on conflict on constraint push_subscriptions_pkey do update
  set user_id  = excluded.user_id,
      p256dh   = excluded.p256dh,
      auth_key = excluded.auth_key,
      language = excluded.language;
end;
$$;

-- Turns notifications off for this device.
create function public.delete_push_subscription(endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from private.push_subscriptions as subscription
  where subscription.endpoint = delete_push_subscription.endpoint
    and subscription.user_id = (select auth.uid());
$$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
revoke execute on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.delete_push_subscription(text) to authenticated;


-- The secret shared with the Edge Function, created once inside the database.
select vault.create_secret(
  encode(extensions.gen_random_bytes(32), 'hex'),
  'notify_new_items_secret',
  'Lets the notify-new-items Edge Function claim notifications (see migration 20261219100000)'
)
where not exists (select 1 from vault.secrets where name = 'notify_new_items_secret');

create function private.vault_secret(secret_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = secret_name;
$$;

revoke execute on function private.vault_secret(text) from public, anon, authenticated;


-- Lists with new open items where nothing was added for two minutes.
create function private.lists_due_for_notification()
returns table (list_id uuid, household_id uuid, since timestamptz, newest timestamptz)
language sql
stable
set search_path = ''
as $$
  select
    list.id,
    list.household_id,
    coalesce(mark.notified_until, list.created_at),
    max(item.listed_at)
  from public.shopping_lists as list
  left join private.list_notification_marks as mark on mark.list_id = list.id
  join public.shopping_items as item
    on item.list_id = list.id
   and not item.is_done
   and item.listed_at > coalesce(mark.notified_until, list.created_at)
  group by list.id, list.household_id, mark.notified_until, list.created_at
  having max(item.listed_at) <= now() - interval '2 minutes';
$$;

revoke execute on function private.lists_due_for_notification() from public, anon, authenticated;


-- Called by the Edge Function: returns one row per device and batch (list + who
-- added the items) and marks those items as announced, so each batch goes out once.
create function public.claim_item_notifications(secret text)
returns table (
  endpoint   text,
  p256dh     text,
  auth_key   text,
  language   text,
  sender     text,
  item_names text[],
  item_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  due record;
begin
  if claim_item_notifications.secret is distinct from private.vault_secret('notify_new_items_secret') then
    raise exception 'Invalid secret' using errcode = '28000';
  end if;

  -- Two overlapping calls must not announce the same items twice.
  if not pg_try_advisory_xact_lock(hashtext('public.claim_item_notifications')) then
    return;
  end if;

  for due in select * from private.lists_due_for_notification() loop
    return query
      select
        subscription.endpoint,
        subscription.p256dh,
        subscription.auth_key,
        subscription.language,
        sender_member.display_name_or_email,
        batch.item_names,
        batch.item_count
      from (
        select
          item.listed_by,
          array_agg(item.name order by item.listed_at, item.name) as item_names,
          count(*)::integer as item_count
        from public.shopping_items as item
        where item.list_id = due.list_id
          and not item.is_done
          and item.listed_at > due.since
        group by item.listed_by
      ) as batch
      left join lateral (
        select coalesce(member.display_name, split_part(account.email, '@', 1)) as display_name_or_email
        from public.household_members as member
        join auth.users as account on account.id = member.user_id
        where member.household_id = due.household_id and member.user_id = batch.listed_by
      ) as sender_member on true
      join public.household_members as recipient
        on recipient.household_id = due.household_id
       and recipient.user_id is distinct from batch.listed_by
      join private.push_subscriptions as subscription on subscription.user_id = recipient.user_id;

    insert into private.list_notification_marks (list_id, notified_until)
    values (due.list_id, due.newest)
    on conflict (list_id) do update set notified_until = excluded.notified_until;
  end loop;
end;
$$;

-- Called by the Edge Function for devices the push service no longer knows.
create function public.forget_push_subscriptions(secret text, endpoints text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if forget_push_subscriptions.secret is distinct from private.vault_secret('notify_new_items_secret') then
    raise exception 'Invalid secret' using errcode = '28000';
  end if;
  delete from private.push_subscriptions as subscription
  where subscription.endpoint = any (forget_push_subscriptions.endpoints);
end;
$$;

-- The Edge Function calls these with the public API key; the secret protects them.
revoke execute on function public.claim_item_notifications(text) from public;
revoke execute on function public.forget_push_subscriptions(text, text[]) from public;
grant execute on function public.claim_item_notifications(text) to anon;
grant execute on function public.forget_push_subscriptions(text, text[]) to anon;


-- Runs every minute; calls the Edge Function only when there is something to announce.
create function private.notify_new_items_if_due()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_url text := private.vault_secret('project_url');
  secret      text := private.vault_secret('notify_new_items_secret');
begin
  if project_url is null or secret is null then
    return;
  end if;
  if not exists (select 1 from private.lists_due_for_notification()) then
    return;
  end if;

  perform net.http_post(
    url := project_url || '/functions/v1/notify-new-items',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 15000
  );
end;
$$;

revoke execute on function private.notify_new_items_if_due() from public, anon, authenticated;

select cron.schedule(
  'notify-new-items',
  '* * * * *',
  'select private.notify_new_items_if_due()'
);
