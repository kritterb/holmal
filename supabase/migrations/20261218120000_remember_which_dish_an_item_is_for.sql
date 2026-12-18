-- "Mach mal Lasagne" puts the ingredients on the list; each of them shows a small
-- "Für Lasagne" below its name. The app sets the dish; null for everything else.

alter table public.shopping_items
  add column dish text check (dish is null or char_length(trim(dish)) between 1 and 80);
