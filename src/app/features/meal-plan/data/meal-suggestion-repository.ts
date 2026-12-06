import { MealPreferences } from '../meal-preferences';

export type SuggestOutcome = 'planned' | 'daily-limit-reached' | 'ai-unavailable' | 'failed';

export interface SuggestRequest {
  householdId: string;
  dates: string[];
  preferences: MealPreferences;
  /** Meals just rejected for these days; the AI suggests something else. */
  avoidTitles: string[];
  language: string;
}

/**
 * Asks the AI for meals and puts them into the plan (which also updates the
 * shopping list). The new meals then arrive through the MealRepository.
 */
export abstract class MealSuggestionRepository {
  abstract suggest(request: SuggestRequest): Promise<SuggestOutcome>;
}
