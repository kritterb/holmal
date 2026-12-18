-- The list shows the newest items first. "Newest" means when an item went on the list,
-- or back on it: "Milch" from "Erledigt" (via the app, Alexa or the meal plan) should
-- show up at the top again, even though the row was created weeks ago.


alter table public.shopping_items
  add column listed_at timestamptz not null default now();

-- Existing items: the best guess we have is when they were created.
-- The updated_at trigger is paused, so "Erledigt" keeps its "last bought" order.
alter table public.shopping_items disable trigger shopping_items_set_updated_at;
update public.shopping_items set listed_at = created_at;
alter table public.shopping_items enable trigger shopping_items_set_updated_at;


-- Every way of putting an item back (app, add_items_by_voice, save_meal) flips is_done
-- to false, so the trigger covers them all.
create function private.set_listed_at_when_reopened()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_done and not new.is_done then
    new.listed_at = now();
  end if;
  return new;
end;
$$;

create trigger shopping_items_set_listed_at
  before update on public.shopping_items
  for each row execute function private.set_listed_at_when_reopened();
