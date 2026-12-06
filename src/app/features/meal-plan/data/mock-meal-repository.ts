import { inject, Injectable } from '@angular/core';
import { StopWatching } from '../../../core/data/stop-watching';
import { ShoppingRepository } from '../../shopping/data/shopping-repository';
import { newShoppingItem } from '../../shopping/shopping-item';
import { Meal, MealDraft } from '../meal';
import { MealRepository, RemoteMealChange } from './meal-repository';

const MEALS_KEY = 'holmal.mock.meals';
/** Which shopping items the mock plan added for which meal, so it can remove them again. */
const ADDED_ITEMS_KEY = 'holmal.mock.mealItems';
const MOCK_LIST_ID = 'demo-list';

/**
 * Mock mode: meals live in localStorage. Like the real backend, saving a meal adds
 * missing ingredients to the (mock) shopping list and replacing it removes them again.
 */
@Injectable()
export class MockMealRepository extends MealRepository {
  private readonly shoppingRepository = inject(ShoppingRepository);

  async loadMeals(_householdId: string, from: string, to: string): Promise<Meal[]> {
    // Like the real backend: tell for each ingredient whether it is open or bought on the list.
    const items = await this.shoppingRepository.loadItems(MOCK_LIST_ID);
    const statusByName = new Map(
      items.map((item) => [item.name.toLowerCase(), item.isDone ? 'bought' : 'open'] as const),
    );

    return this.readMeals()
      .filter((meal) => meal.date >= from && meal.date <= to)
      .map((meal) => ({
        ...meal,
        listStatus: Object.fromEntries(
          meal.ingredients.flatMap((ingredient) => {
            const status = statusByName.get(ingredient.toLowerCase());
            return status ? [[ingredient.toLowerCase(), status]] : [];
          }),
        ),
      }));
  }

  async saveMeal(_householdId: string, draft: MealDraft): Promise<void> {
    const previous = this.readMeals().find((meal) => meal.date === draft.date);
    if (previous) {
      await this.removeAddedItems(previous.id);
    }

    const meal: Meal = { ...draft, id: previous?.id ?? crypto.randomUUID(), listStatus: {} };
    this.writeMeals([...this.readMeals().filter((other) => other.id !== meal.id), meal]);
    await this.addMissingIngredients(meal);
  }

  async deleteMeal(mealId: string): Promise<void> {
    await this.removeAddedItems(mealId);
    this.writeMeals(this.readMeals().filter((meal) => meal.id !== mealId));
  }

  watchChanges(_householdId: string, _onChange: (change: RemoteMealChange) => void): StopWatching {
    return () => undefined; // nobody else edits the mock plan
  }

  private async addMissingIngredients(meal: Meal): Promise<void> {
    const items = await this.shoppingRepository.loadItems(MOCK_LIST_ID);
    const addedIds: string[] = [];

    for (const ingredient of meal.ingredients) {
      const existing = items.find((item) => item.name.toLowerCase() === ingredient.toLowerCase());
      if (existing && !existing.isDone) {
        continue;
      }
      const item = newShoppingItem(existing?.name ?? ingredient, {
        ...(existing && { id: existing.id }), // reopen a bought item instead of adding a duplicate
        addedByPlan: true,
        neededFor: [{ title: meal.title, date: meal.date }],
      });
      await this.shoppingRepository.saveItem(MOCK_LIST_ID, item);
      addedIds.push(item.id);
    }
    this.writeAddedItems({ ...this.readAddedItems(), [meal.id]: addedIds });
  }

  private async removeAddedItems(mealId: string): Promise<void> {
    const addedItems = this.readAddedItems();
    const items = await this.shoppingRepository.loadItems(MOCK_LIST_ID);
    for (const itemId of addedItems[mealId] ?? []) {
      const item = items.find((candidate) => candidate.id === itemId);
      if (item && !item.isDone) {
        await this.shoppingRepository.deleteItem(itemId);
      }
    }
    delete addedItems[mealId];
    this.writeAddedItems(addedItems);
  }

  private readMeals(): Meal[] {
    return JSON.parse(localStorage.getItem(MEALS_KEY) ?? '[]') as Meal[];
  }

  private writeMeals(meals: Meal[]): void {
    localStorage.setItem(MEALS_KEY, JSON.stringify(meals));
  }

  private readAddedItems(): Record<string, string[]> {
    return JSON.parse(localStorage.getItem(ADDED_ITEMS_KEY) ?? '{}') as Record<string, string[]>;
  }

  private writeAddedItems(addedItems: Record<string, string[]>): void {
    localStorage.setItem(ADDED_ITEMS_KEY, JSON.stringify(addedItems));
  }
}
