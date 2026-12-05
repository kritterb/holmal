-- Newer Supabase projects don't grant table access to API roles automatically.
-- Without these grants every request fails with "permission denied", before
-- Row Level Security is even checked. The RLS policies from the first migration
-- still decide which rows a logged-in user may see or change.
--
-- Only what the app needs is granted; `anon` (logged out) gets nothing.

grant select, update (name) on public.households to authenticated;
grant select, delete on public.household_members to authenticated;
grant select, insert, update, delete on public.shopping_lists to authenticated;
grant select, insert, update, delete on public.shopping_items to authenticated;
