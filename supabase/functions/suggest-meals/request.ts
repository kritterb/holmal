import { z } from 'zod';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

export const MealPreferences = z.object({
  diet: z.enum(['any', 'vegetarian', 'vegan']).default('any'),
  /** Ready in about 30 minutes. */
  quick: z.boolean().default(false),
  kidFriendly: z.boolean().default(false),
  /** Free text, e.g. "viel Gemüse, keine Pilze". */
  wishes: z.string().max(200).default(''),
});

/** What the app sends: which days to plan for, and how. */
export const SuggestMealsRequest = z.object({
  householdId: z.string().uuid(),
  dates: z.array(isoDate).min(1).max(7),
  preferences: MealPreferences.default({}),
  /** Meals the family just rejected for these days; the AI should suggest something else. */
  avoidTitles: z.array(z.string().max(120)).max(14).default([]),
  language: z.enum(['de', 'en']).default('de'),
});

export type MealPreferences = z.infer<typeof MealPreferences>;
export type SuggestMealsRequest = z.infer<typeof SuggestMealsRequest>;
