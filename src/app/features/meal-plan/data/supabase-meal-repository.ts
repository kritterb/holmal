import { inject, Injectable } from '@angular/core';
import { StopWatching } from '../../../core/data/stop-watching';
import { Tables } from '../../../core/supabase/database.types';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import { Meal, MealDraft } from '../meal';
import { MealRepository, RemoteMealChange } from './meal-repository';

type MealRow = Tables<'meals'>;

// Includes the shopping items linked to each meal, to show what is bought already.
const MEAL_COLUMNS =
  'id, meal_date, title, description, ingredients, pantry_items, source, shopping_item_meals (shopping_items (name, is_done))';

@Injectable()
export class SupabaseMealRepository extends MealRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  async loadMeals(householdId: string, from: string, to: string): Promise<Meal[]> {
    const { data, error } = await this.supabase
      .from('meals')
      .select(MEAL_COLUMNS)
      .eq('household_id', householdId)
      .gte('meal_date', from)
      .lte('meal_date', to)
      .order('meal_date');

    if (error) {
      throw error;
    }
    return data.map((row) =>
      toMeal(
        row,
        Object.fromEntries(
          row.shopping_item_meals.flatMap(({ shopping_items: item }) =>
            item ? [[item.name.toLowerCase(), item.is_done ? 'bought' : 'open']] : [],
          ),
        ),
      ),
    );
  }

  async saveMeal(householdId: string, draft: MealDraft): Promise<void> {
    // save_meal() also adds the ingredients to the shopping list.
    const { error } = await this.supabase.rpc('save_meal', {
      target_household_id: householdId,
      meal_date: draft.date,
      title: draft.title,
      description: draft.description ?? undefined,
      ingredients: draft.ingredients,
      pantry_items: draft.pantryItems,
      source: draft.source,
    });
    if (error) {
      throw error;
    }
  }

  async deleteMeal(mealId: string): Promise<void> {
    const { error } = await this.supabase.rpc('delete_meal', { target_meal_id: mealId });
    if (error) {
      throw error;
    }
  }

  watchChanges(householdId: string, onChange: (change: RemoteMealChange) => void): StopWatching {
    const mealsOfThisHousehold = `household_id=eq.${householdId}`;
    const reportSaved = (payload: { new: MealRow }) =>
      onChange({ kind: 'saved', meal: toMeal(payload.new) });

    const channel = this.supabase
      .channel(`meals:${householdId}`)
      .on<MealRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'meals', filter: mealsOfThisHousehold },
        reportSaved,
      )
      .on<MealRow>(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'meals', filter: mealsOfThisHousehold },
        reportSaved,
      )
      // Delete events can't be filtered; unknown ids are ignored by the store.
      .on<MealRow>(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'meals' },
        (payload) => {
          if (payload.old.id) {
            onChange({ kind: 'deleted', mealId: payload.old.id });
          }
        },
      )
      .subscribe();

    return () => void this.supabase.removeChannel(channel);
  }
}

/** Live updates don't include the list status; the store keeps the last known one. */
function toMeal(
  row: Pick<
    MealRow,
    'id' | 'meal_date' | 'title' | 'description' | 'ingredients' | 'pantry_items' | 'source'
  >,
  listStatus: Meal['listStatus'] = {},
): Meal {
  return {
    id: row.id,
    date: row.meal_date,
    title: row.title,
    description: row.description,
    ingredients: row.ingredients,
    pantryItems: row.pantry_items,
    source: row.source === 'ai' ? 'ai' : 'manual',
    listStatus,
  };
}
