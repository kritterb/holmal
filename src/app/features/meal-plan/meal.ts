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
}

/** What the user enters or the AI suggests for a day. */
export type MealDraft = Omit<Meal, 'id'>;
