-- Remembers when each person last looked at a shopping list, so the app can
-- highlight what is new for them (items others or the meal plan added since).


create table public.shopping_list_visits (
  list_id      uuid not null references public.shopping_lists (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

alter table public.shopping_list_visits enable row level security;

create policy "Users can view their own visits"
  on public.shopping_list_visits for select to authenticated
  using (user_id = (select auth.uid()));

-- Written only through mark_list_seen().
revoke all on public.shopping_list_visits from anon, authenticated;
grant select on public.shopping_list_visits to authenticated;


-- Records that the caller is looking at the list now and returns when they saw it
-- the time before (null on the very first visit).
create function public.mark_list_seen(target_list_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  previously_seen_at timestamptz;
begin
  if not private.can_access_list(target_list_id) then
    raise exception 'List not found' using errcode = '42501';
  end if;

  select last_seen_at into previously_seen_at
  from public.shopping_list_visits
  where list_id = target_list_id and user_id = auth.uid();

  insert into public.shopping_list_visits (list_id, user_id, last_seen_at)
  values (target_list_id, auth.uid(), now())
  on conflict (list_id, user_id) do update set last_seen_at = excluded.last_seen_at;

  return previously_seen_at;
end;
$$;

revoke execute on function public.mark_list_seen(uuid) from public, anon;
grant execute on function public.mark_list_seen(uuid) to authenticated;
