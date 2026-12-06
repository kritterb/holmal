-- Adding items by voice (Siri shortcut today; Alexa, MCP or AI later).
--
-- A voice assistant can't log in, so each person creates a personal API token in the app.
-- The token is shown once; only its SHA-256 hash is stored. The shortcut sends the token
-- and the spoken text to add_items_by_voice(), which adds the items to the person's list.
--
--   "Milch, Eier und Brot"  →  Milch · Eier · Brot


-- ─── Tokens ─────────────────────────────────────────────────────────────────

create table public.api_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  label        text not null check (char_length(trim(label)) between 1 and 40),
  token_hash   text not null unique,
  -- The first characters of the token, so people can tell their tokens apart.
  token_hint   text not null,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz
);
create index api_tokens_user_id_idx on public.api_tokens (user_id);

alter table public.api_tokens enable row level security;

create policy "Users can view their own tokens"
  on public.api_tokens for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can revoke their own tokens"
  on public.api_tokens for delete to authenticated
  using (user_id = (select auth.uid()));

-- The hash is never readable through the API. Tokens are created via create_api_token().
revoke all on public.api_tokens from anon, authenticated;
grant select (id, label, token_hint, created_at, last_used_at) on public.api_tokens to authenticated;
grant delete on public.api_tokens to authenticated;


create function private.hash_token(token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(extensions.digest(token, 'sha256'), 'hex');
$$;

-- Creates a token for the caller and returns it in plain text. This is the only time it is visible.
create function public.create_api_token(label text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_token text := 'holmal_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;

  insert into public.api_tokens (user_id, label, token_hash, token_hint)
  values (auth.uid(), trim(create_api_token.label), private.hash_token(new_token), left(new_token, 14));

  return new_token;
end;
$$;

revoke execute on function public.create_api_token(text) from public, anon;
grant execute on function public.create_api_token(text) to authenticated;


-- ─── Turning spoken text into item names ────────────────────────────────────

-- "milch, Eier und brot." → {Milch, Eier, Brot}
create function private.split_spoken_items(spoken_text text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(item_name order by first_position), '{}')
  from (
    select
      -- one entry per name, ignoring case; first letter capitalized
      min(upper(left(cleaned, 1)) || substr(cleaned, 2)) as item_name,
      min(position) as first_position
    from (
      select
        -- collapse whitespace, drop the full stop Siri adds at the end
        trim(both ' .!?' from regexp_replace(part, '\s+', ' ', 'g')) as cleaned,
        position
      from regexp_split_to_table(
             spoken_text,
             '\s*(,|;|\n|&|\s+und\s+|\s+and\s+|\s+sowie\s+)\s*',
             'i'
           ) with ordinality as parts (part, position)
    ) as cleaned_parts
    where cleaned <> ''
    group by lower(cleaned)
  ) as names;
$$;

-- {Milch, Eier, Brot} → "Milch, Eier und Brot"
create function private.join_names(names text[], and_word text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when cardinality(names) = 0 then ''
    when cardinality(names) = 1 then names[1]
    else array_to_string(names[1:cardinality(names) - 1], ', ') || ' ' || and_word || ' ' || names[cardinality(names)]
  end;
$$;


-- ─── The function the Siri shortcut calls ───────────────────────────────────

-- Adds the spoken items to the token owner's shopping list and returns a sentence
-- for Siri to read out, e.g. {"message": "Milch und Eier stehen jetzt auf der Liste."}.
-- Items that are already open are skipped; items bought before are put back on the list.
create function public.add_items_by_voice(token text, items text, language text default 'de')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_german    boolean := coalesce(add_items_by_voice.language, 'de') <> 'en';
  owner_id     uuid;
  target_list  uuid;
  item_name    text;
  existing     public.shopping_items;
  added        text[] := '{}';
  already_open text[] := '{}';
  message      text;
begin
  update public.api_tokens
  set last_used_at = now()
  where token_hash = private.hash_token(add_items_by_voice.token)
  returning user_id into owner_id;

  if owner_id is null then
    raise exception 'Invalid token' using errcode = '28000';
  end if;

  -- Same list the app shows: the first list of the user's first household.
  select list.id into target_list
  from public.household_members as member
  join public.households as household on household.id = member.household_id
  join public.shopping_lists as list on list.household_id = household.id
  where member.user_id = owner_id
  order by household.created_at, list.created_at
  limit 1;

  if target_list is null then
    return jsonb_build_object('message', case when is_german
      then 'Du hast noch keine Einkaufsliste. Öffne zuerst holmal.'
      else 'You don''t have a shopping list yet. Open holmal first.' end);
  end if;

  foreach item_name in array private.split_spoken_items(add_items_by_voice.items) loop
    select * into existing
    from public.shopping_items
    where list_id = target_list and lower(name) = lower(item_name)
    limit 1;

    if existing.id is null then
      insert into public.shopping_items (list_id, name, created_by)
      values (target_list, item_name, owner_id);
      added := added || item_name;
    elsif existing.is_done then
      update public.shopping_items set is_done = false where id = existing.id;
      added := added || existing.name;
    else
      already_open := already_open || existing.name;
    end if;

    existing := null;
  end loop;

  if cardinality(added) = 0 and cardinality(already_open) = 0 then
    message := case when is_german then 'Ich habe leider nichts verstanden.' else 'Sorry, I didn''t catch that.' end;
  else
    message := concat_ws(' ',
      case when cardinality(added) = 1 then
        private.join_names(added, case when is_german then 'und' else 'and' end)
          || case when is_german then ' steht jetzt auf der Liste.' else ' is now on the list.' end
      when cardinality(added) > 1 then
        private.join_names(added, case when is_german then 'und' else 'and' end)
          || case when is_german then ' stehen jetzt auf der Liste.' else ' are now on the list.' end
      end,
      case when cardinality(already_open) = 1 then
        private.join_names(already_open, case when is_german then 'und' else 'and' end)
          || case when is_german then ' stand schon drauf.' else ' was already on it.' end
      when cardinality(already_open) > 1 then
        private.join_names(already_open, case when is_german then 'und' else 'and' end)
          || case when is_german then ' standen schon drauf.' else ' were already on it.' end
      end
    );
  end if;

  return jsonb_build_object('message', message, 'added', to_jsonb(added), 'alreadyOnList', to_jsonb(already_open));
end;
$$;

-- Called by the shortcut with the public API key, so anon may execute it; the token is the credential.
revoke execute on function public.add_items_by_voice(text, text, text) from public;
grant execute on function public.add_items_by_voice(text, text, text) to anon, authenticated;
