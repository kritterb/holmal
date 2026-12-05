-- holmal: households (a family or flat share), their members, shopping lists and items.
--
--   households ─┬─ household_members   who belongs to the household
--               └─ shopping_lists      several named lists per household
--                     └─ shopping_items
--
-- Access rule everywhere: you can only see and change data of households you are a member of.
-- New households and joining by invite code go through the two functions at the bottom,
-- so membership can never be inserted directly by a client.


-- ─── Helpers (in a schema that is not exposed through the API) ────────────────

create schema if not exists private;

-- Readable, unambiguous invite code, e.g. "K7MQ2XTA9P" (no 0/O, 1/I).
create function private.generate_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(random_bytes, position) % 32) + 1, 1), '')
  from extensions.gen_random_bytes(10) as random_bytes, generate_series(0, 9) as position;
$$;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ─── Tables ─────────────────────────────────────────────────────────────────

create table public.households (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(trim(name)) between 1 and 80),
  invite_code text not null unique default private.generate_invite_code(),
  created_at  timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default 'member' check (role in ('owner', 'member')),
  joined_at    timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_id_idx on public.household_members (user_id);

create table public.shopping_lists (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(trim(name)) between 1 and 80),
  created_at   timestamptz not null default now()
);
create index shopping_lists_household_id_idx on public.shopping_lists (household_id);

create table public.shopping_items (
  -- The app creates ids itself, so new items show up instantly (optimistic updates).
  id         uuid primary key default gen_random_uuid(),
  list_id    uuid not null references public.shopping_lists (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 200),
  is_done    boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index shopping_items_list_id_idx on public.shopping_items (list_id);

create trigger shopping_items_set_updated_at
  before update on public.shopping_items
  for each row execute function private.set_updated_at();


-- ─── Access checks (security definer avoids recursive RLS lookups) ──────────

create function private.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members
    where household_id = target_household_id
      and user_id = (select auth.uid())
  );
$$;

create function private.can_access_list(target_list_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shopping_lists as list
    join public.household_members as member on member.household_id = list.household_id
    where list.id = target_list_id
      and member.user_id = (select auth.uid())
  );
$$;

grant usage on schema private to authenticated;
grant execute on function private.is_household_member(uuid) to authenticated;
grant execute on function private.can_access_list(uuid) to authenticated;


-- ─── Row Level Security ─────────────────────────────────────────────────────

alter table public.households        enable row level security;
alter table public.household_members enable row level security;
alter table public.shopping_lists    enable row level security;
alter table public.shopping_items    enable row level security;

-- Logged-out visitors get nothing at all.
revoke all on public.households, public.household_members, public.shopping_lists, public.shopping_items from anon;

-- households: members can read; owners can rename. Created via create_household().
create policy "Members can view their households"
  on public.households for select to authenticated
  using ((select private.is_household_member(id)));

create policy "Owners can rename their households"
  on public.households for update to authenticated
  using (exists (
    select 1 from public.household_members
    where household_members.household_id = households.id
      and household_members.user_id = (select auth.uid())
      and household_members.role = 'owner'
  ));

-- household_members: see who else is in your household; leave it yourself.
-- Joining happens via join_household().
create policy "Members can view fellow members"
  on public.household_members for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy "Members can leave a household"
  on public.household_members for delete to authenticated
  using (user_id = (select auth.uid()));

-- shopping_lists: full access for household members.
create policy "Members can view lists"
  on public.shopping_lists for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy "Members can create lists"
  on public.shopping_lists for insert to authenticated
  with check ((select private.is_household_member(household_id)));

create policy "Members can rename lists"
  on public.shopping_lists for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "Members can delete lists"
  on public.shopping_lists for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- shopping_items: full access for members of the list's household.
create policy "Members can view items"
  on public.shopping_items for select to authenticated
  using ((select private.can_access_list(list_id)));

create policy "Members can add items"
  on public.shopping_items for insert to authenticated
  with check ((select private.can_access_list(list_id)));

create policy "Members can change items"
  on public.shopping_items for update to authenticated
  using ((select private.can_access_list(list_id)))
  with check ((select private.can_access_list(list_id)));

create policy "Members can delete items"
  on public.shopping_items for delete to authenticated
  using ((select private.can_access_list(list_id)));


-- ─── Functions the app calls ────────────────────────────────────────────────

-- Creates a household with the caller as owner and a first shopping list.
create function public.create_household(household_name text, first_list_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_household_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;

  insert into public.households (name) values (trim(household_name))
    returning id into new_household_id;

  insert into public.household_members (household_id, user_id, role)
    values (new_household_id, auth.uid(), 'owner');

  insert into public.shopping_lists (household_id, name)
    values (new_household_id, trim(first_list_name));

  return new_household_id;
end;
$$;

-- Adds the caller to the household with this invite code. Returns null for an unknown code.
create function public.join_household(invite_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_household_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;

  select id into found_household_id
  from public.households
  where households.invite_code = upper(trim(join_household.invite_code));

  if found_household_id is null then
    return null;
  end if;

  insert into public.household_members (household_id, user_id)
    values (found_household_id, auth.uid())
    on conflict do nothing;

  return found_household_id;
end;
$$;

revoke execute on function public.create_household(text, text) from public, anon;
revoke execute on function public.join_household(text) from public, anon;
grant execute on function public.create_household(text, text) to authenticated;
grant execute on function public.join_household(text) to authenticated;


-- ─── Realtime: everyone in the household sees changes instantly ─────────────

alter table public.shopping_items replica identity full;
alter publication supabase_realtime add table public.shopping_items;
