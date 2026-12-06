/** A planned lunch. Dates are ISO strings ("2026-12-08") to avoid time zone surprises. */
export interface Meal {
  id: string;
  date: string;
  title: string;
  description: string | null;
  /** Put on the shopping list automatically. */
  ingredients: string[];
  /** Staples like salt or oil: shown with the meal, never put on the list. */
  pantryItems: string[];
  source: 'manual' | 'ai';
  /**
   * What the shopping list says about each ingredient, by lowercase name.
   * An ingredient without an entry is not on the list (deleted, or the meal is in the past).
   */
  listStatus: Readonly<Record<string, 'open' | 'bought'>>;
}

/** What the user enters or the AI suggests for a day. */
export type MealDraft = Omit<Meal, 'id' | 'listStatus'>;

export type IngredientStatus = 'open' | 'bought' | 'not-on-list';

export function ingredientStatus(meal: Meal, ingredient: string): IngredientStatus {
  return meal.listStatus[ingredient.toLowerCase()] ?? 'not-on-list';
}
