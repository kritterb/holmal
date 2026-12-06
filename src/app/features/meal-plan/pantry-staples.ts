/**
 * Things most kitchens have anyway. They are shown with a meal
 * but never put on the shopping list.
 */
export const PANTRY_STAPLES: readonly string[] = [
  'Salz',
  'Pfeffer',
  'Zucker',
  'Mehl',
  'Öl',
  'Olivenöl',
  'Rapsöl',
  'Sonnenblumenöl',
  'Essig',
  'Balsamico',
  'Senf',
  'Ketchup',
  'Brühe',
  'Gemüsebrühe',
  'Paprikapulver',
  'Currypulver',
  'Oregano',
  'Basilikum',
  'Thymian',
  'Zimt',
  'Muskat',
  'Backpulver',
  'Speisestärke',
  'Sojasauce',
  'Wasser',
];

export interface SplitIngredients {
  shopping: string[];
  pantry: string[];
}

/**
 * Turns what someone typed ("Nudeln, Tomaten\nSalz und Pfeffer") into ingredient
 * names and separates the pantry staples.
 */
export function splitIngredients(text: string): SplitIngredients {
  const names = text
    .split(/\s*(?:,|;|\n|\s+und\s+)\s*/i)
    .map((name) => name.trim().replace(/\s+/g, ' '))
    .filter((name) => name !== '')
    .map((name) => name.charAt(0).toUpperCase() + name.slice(1));

  const uniqueNames = names.filter(
    (name, index) =>
      names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === index,
  );

  return {
    shopping: uniqueNames.filter((name) => !isPantryStaple(name)),
    pantry: uniqueNames.filter(isPantryStaple),
  };
}

export function isPantryStaple(name: string): boolean {
  return PANTRY_STAPLES.some((staple) => staple.toLowerCase() === name.trim().toLowerCase());
}
