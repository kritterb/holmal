import { z } from 'zod';
import { isPantryStaple } from '../_shared/pantry.ts';

/** The JSON shape every AI provider must return. */
const MealSuggestion = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).default(''),
  ingredients: z.array(z.string().trim().min(1).max(60)).max(25),
  pantryItems: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
});

const MealSuggestions = z.object({
  meals: z.array(MealSuggestion).min(1),
});

export type MealSuggestion = z.infer<typeof MealSuggestion>;

export class InvalidSuggestionsError extends Error {}

/**
 * Checks what the AI returned and tidies it up: capitalized names, no duplicates,
 * staples moved to the pantry even if the AI put them on the shopping list.
 */
export function parseSuggestions(raw: unknown, expectedCount: number): MealSuggestion[] {
  const parsed = MealSuggestions.safeParse(raw);
  if (!parsed.success) {
    throw new InvalidSuggestionsError(parsed.error.message);
  }
  if (parsed.data.meals.length < expectedCount) {
    throw new InvalidSuggestionsError(`expected ${expectedCount} meals, got ${parsed.data.meals.length}`);
  }

  return parsed.data.meals.slice(0, expectedCount).map((meal) => {
    const allIngredients = unique([...meal.ingredients, ...meal.pantryItems].map(capitalize));
    return {
      title: meal.title,
      description: meal.description,
      ingredients: allIngredients.filter((name) => !isPantryStaple(name)),
      pantryItems: allIngredients.filter(isPantryStaple),
    };
  });
}

function capitalize(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, ' ');
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function unique(names: string[]): string[] {
  return names.filter(
    (name, index) => names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === index,
  );
}
