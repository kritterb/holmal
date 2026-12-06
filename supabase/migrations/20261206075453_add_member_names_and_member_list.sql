-- Show who belongs to a household, with a display name each member can set themselves.
--
-- Emails live in auth.users, which the API never exposes. list_household_members()
-- reads them on the server and only for members of the caller's own household; without
-- a display name, the part of the email before the @ is shown.


alter table public.household_members
  add column display_name text check (char_length(trim(display_name)) between 1 and 40);

-- Members may change their own display name, and nothing else.
grant update (display_name) on public.household_members to authenticated;

create policy "Members can rename themselves"
  on public.household_members for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));


create function public.list_household_members(target_household_id uuid)
returns table (
  user_id      uuid,
  display_name text,
  role         text,
  joined_at    timestamptz,
  is_me        boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    member.user_id,
    coalesce(member.display_name, split_part(account.email, '@', 1)) as display_name,
    member.role,
    member.joined_at,
    member.user_id = (select auth.uid()) as is_me
  from public.household_members as member
  join auth.users as account on account.id = member.user_id
  where member.household_id = target_household_id
    and private.is_household_member(target_household_id)
  order by member.joined_at;
$$;

revoke execute on function public.list_household_members(uuid) from public, anon;
grant execute on function public.list_household_members(uuid) to authenticated;
