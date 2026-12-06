/** What the family wants from AI suggestions. Mirrors the Edge Function's request. */
export interface MealPreferences {
  diet: 'any' | 'vegetarian' | 'vegan';
  /** Ready in about 30 minutes. */
  quick: boolean;
  kidFriendly: boolean;
  /** Free text, e.g. "viel Gemüse, keine Pilze". */
  wishes: string;
}

export const DEFAULT_MEAL_PREFERENCES: MealPreferences = {
  diet: 'any',
  quick: false,
  kidFriendly: false,
  wishes: '',
};
