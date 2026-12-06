-- Meal plan: one lunch per day and household. The ingredients of planned meals are kept
-- on the shopping list automatically:
--
--   save a meal    → its ingredients are added to the list (pantry staples are not)
--   replace/delete → its ingredients that are still open and were only added for
--                    the plan are removed again
--
-- Items the family added themselves, or already bought, are never touched.
-- An ingredient needed by two meals is on the list once and stays until both are gone.


-- ─── Tables ─────────────────────────────────────────────────────────────────

create table public.meals (
  id            uuid primary key default gen_random_uuid(),
  household_id  uuid not null references public.households (id) on delete cascade,
  meal_date     date not null,
  -- Only lunch for now; dinner etc. can be added to this list later.
  slot          text not null default 'lunch' check (slot in ('lunch')),
  title         text not null check (char_length(trim(title)) between 1 and 120),
  description   text check (char_length(description) <= 500),
  -- What goes on the shopping list.
  ingredients   text[] not null default '{}',
  -- Staples like salt or oil: shown with the meal, never put on the list.
  pantry_items  text[] not null default '{}',
  source        text not null default 'manual' check (source in ('manual', 'ai')),
  created_by    uuid default auth.uid() references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (household_id, meal_date, slot)
);
create index meals_household_date_idx on public.meals (household_id, meal_date);

create trigger meals_set_updated_at
  before update on public.meals
  for each row execute function private.set_updated_at();

-- Which shopping items are needed for which meal.
create table public.shopping_item_meals (
  item_id uuid not null references public.shopping_items (id) on delete cascade,
  meal_id uuid not null references public.meals (id) on delete cascade,
  primary key (item_id, meal_id)
);
create index shopping_item_meals_meal_id_idx on public.shopping_item_meals (meal_id);

-- True if the plan put the item on the list (and may take it off again).
alter table public.shopping_items
  add column added_by_plan boolean not null default false;


-- ─── Access ─────────────────────────────────────────────────────────────────

alter table public.meals enable row level security;
alter table public.shopping_item_meals enable row level security;

create policy "Members can view meals"
  on public.meals for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy "Members can view which items belong to which meal"
  on public.shopping_item_meals for select to authenticated
  using ((select private.can_access_list(
    (select list_id from public.shopping_items where id = item_id)
  )));

-- Reading only; meals are changed through save_meal() / delete_meal(),
-- so the shopping list always stays in sync.
revoke all on public.meals, public.shopping_item_meals from anon, authenticated;
grant select on public.meals, public.shopping_item_meals to authenticated;


-- ─── Keeping the shopping list in sync ──────────────────────────────────────

-- "  zwiebeln " → "Zwiebeln"
create function private.normalize_item_name(raw_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(left(cleaned, 1)) || substr(cleaned, 2)
  from (select trim(regexp_replace(raw_name, '\s+', ' ', 'g')) as cleaned) as input;
$$;

-- Meals of past days don't touch the list. The family lives in Germany for now.
create function private.today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Berlin')::date;
$$;

create function private.add_meal_to_list(target_meal_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  meal        public.meals;
  target_list uuid;
  ingredient  text;
  item_id     uuid;
  item_done   boolean;
begin
  select * into meal from public.meals where id = target_meal_id;
  if meal.meal_date < private.today() then
    return;
  end if;

  -- The list the app shows: the household's first list.
  select id into target_list
  from public.shopping_lists
  where household_id = meal.household_id
  order by created_at
  limit 1;
  if target_list is null then
    return;
  end if;

  foreach ingredient in array meal.ingredients loop
    ingredient := private.normalize_item_name(ingredient);
    continue when ingredient = '';

    select id, is_done into item_id, item_done
    from public.shopping_items
    where list_id = target_list and lower(name) = lower(ingredient)
    limit 1;

    if item_id is null then
      insert into public.shopping_items (list_id, name, created_by, added_by_plan)
      values (target_list, ingredient, meal.created_by, true)
      returning id into item_id;
    elsif item_done then
      -- Bought before: needed again for this meal.
      update public.shopping_items set is_done = false, added_by_plan = true where id = item_id;
    end if;
    -- An item that is already open stays as it is (maybe the family added it themselves).

    insert into public.shopping_item_meals (item_id, meal_id)
    values (item_id, meal.id)
    on conflict do nothing;

    item_id := null;
  end loop;
end;
$$;

create function private.remove_meal_from_list(target_meal_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  linked_items uuid[];
begin
  with removed_links as (
    delete from public.shopping_item_meals
    where meal_id = target_meal_id
    returning item_id
  )
  select array_agg(item_id) into linked_items from removed_links;

  -- Only items the plan added, that are still open and no other meal needs.
  delete from public.shopping_items as item
  where item.id = any (coalesce(linked_items, '{}'))
    and item.added_by_plan
    and not item.is_done
    and not exists (select 1 from public.shopping_item_meals as link where link.item_id = item.id);
end;
$$;


-- ─── Functions the app calls ────────────────────────────────────────────────

-- Creates or replaces the meal of that day and updates the shopping list. Returns the meal id.
create function public.save_meal(
  target_household_id uuid,
  meal_date           date,
  title               text,
  ingredients         text[] default '{}',
  pantry_items        text[] default '{}',
  description         text default null,
  source              text default 'manual'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_meal_id uuid;
begin
  if not private.is_household_member(target_household_id) then
    raise exception 'Not a member of this household' using errcode = '42501';
  end if;

  select id into saved_meal_id
  from public.meals
  where household_id = target_household_id and meals.meal_date = save_meal.meal_date and slot = 'lunch';

  if saved_meal_id is null then
    insert into public.meals (household_id, meal_date, title, description, ingredients, pantry_items, source)
    values (target_household_id, save_meal.meal_date, trim(save_meal.title), nullif(trim(save_meal.description), ''),
            save_meal.ingredients, save_meal.pantry_items, save_meal.source)
    returning id into saved_meal_id;
  else
    perform private.remove_meal_from_list(saved_meal_id);
    update public.meals
    set title = trim(save_meal.title),
        description = nullif(trim(save_meal.description), ''),
        ingredients = save_meal.ingredients,
        pantry_items = save_meal.pantry_items,
        source = save_meal.source,
        created_by = auth.uid()
    where id = saved_meal_id;
  end if;

  perform private.add_meal_to_list(saved_meal_id);
  return saved_meal_id;
end;
$$;

-- Removes a meal from the plan and its ingredients from the list (if nobody else needs them).
create function public.delete_meal(target_meal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  meal_household uuid;
begin
  select household_id into meal_household from public.meals where id = target_meal_id;
  if meal_household is null or not private.is_household_member(meal_household) then
    raise exception 'Meal not found' using errcode = '42501';
  end if;

  perform private.remove_meal_from_list(target_meal_id);
  delete from public.meals where id = target_meal_id;
end;
$$;

revoke execute on function public.save_meal(uuid, date, text, text[], text[], text, text) from public, anon;
revoke execute on function public.delete_meal(uuid) from public, anon;
grant execute on function public.save_meal(uuid, date, text, text[], text[], text, text) to authenticated;
grant execute on function public.delete_meal(uuid) to authenticated;


-- ─── Realtime: the plan updates live on every device ────────────────────────

alter table public.meals replica identity full;
alter publication supabase_realtime add table public.meals;
