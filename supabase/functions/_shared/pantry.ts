/**
 * Kitchen staples that never go on the shopping list. Keep in sync with
 * src/app/features/meal-plan/pantry-staples.ts (the app uses it for manual entries).
 */
export const PANTRY_STAPLES = [
  'Salz', 'Pfeffer', 'Zucker', 'Mehl', 'Öl', 'Olivenöl', 'Rapsöl', 'Sonnenblumenöl',
  'Essig', 'Balsamico', 'Senf', 'Ketchup', 'Brühe', 'Gemüsebrühe', 'Paprikapulver',
  'Currypulver', 'Oregano', 'Basilikum', 'Thymian', 'Zimt', 'Muskat', 'Backpulver',
  'Speisestärke', 'Sojasauce', 'Wasser',
];

export function isPantryStaple(name: string): boolean {
  return PANTRY_STAPLES.some((staple) => staple.toLowerCase() === name.trim().toLowerCase());
}
