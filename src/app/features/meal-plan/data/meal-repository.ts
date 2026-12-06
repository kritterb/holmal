import { StopWatching } from '../../../core/data/stop-watching';
import { Meal, MealDraft } from '../meal';

export type RemoteMealChange = { kind: 'saved'; meal: Meal } | { kind: 'deleted'; mealId: string };

/**
 * Where the meal plan is stored. Saving or deleting a meal also updates the
 * shopping list (its ingredients are added or removed).
 */
export abstract class MealRepository {
  /** Meals between `from` and `to` (both inclusive, ISO dates). */
  abstract loadMeals(householdId: string, from: string, to: string): Promise<Meal[]>;

  /** Creates or replaces the meal of `draft.date`. */
  abstract saveMeal(householdId: string, draft: MealDraft): Promise<void>;

  abstract deleteMeal(mealId: string): Promise<void>;

  /** Reports changes made by others, live. */
  abstract watchChanges(
    householdId: string,
    onChange: (change: RemoteMealChange) => void,
  ): StopWatching;
}
