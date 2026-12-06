import { computed, inject, Service, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { StopWatching } from '../../core/data/stop-watching';
import { addDays, dateRange, toIsoDate } from '../../shared/dates';
import { MealRepository, RemoteMealChange } from './data/meal-repository';
import { Meal, MealDraft } from './meal';

export interface PlanDay {
  date: string;
  meal: Meal | null;
}

const INITIAL_DAY_COUNT = 14;
const DAYS_PER_STEP = 7;

/**
 * The meal plan as a running list of days, starting today.
 * Earlier and later days can be added to the view step by step.
 */
@Service()
export class MealPlanStore {
  private readonly repository = inject(MealRepository);

  private readonly mealsByDate = signal<ReadonlyMap<string, Meal>>(new Map());
  private readonly firstDay = signal(toIsoDate(new Date()));
  private readonly dayCount = signal(INITIAL_DAY_COUNT);
  private readonly syncFailedEvents = new Subject<void>();

  private householdId: string | null = null;
  private stopWatchingChanges?: StopWatching;

  readonly today = toIsoDate(new Date());
  readonly isLoaded = signal(false);
  readonly showsEarlierDays = computed(() => this.firstDay() < this.today);

  readonly days = computed<PlanDay[]>(() =>
    dateRange(this.firstDay(), this.dayCount()).map((date) => ({
      date,
      meal: this.mealsByDate().get(date) ?? null,
    })),
  );

  /** Emits when loading or saving failed, e.g. because the phone is offline. */
  readonly syncFailed = this.syncFailedEvents.asObservable();

  async connect(householdId: string): Promise<void> {
    if (householdId === this.householdId) {
      await this.reload();
      return;
    }
    this.disconnect();
    this.householdId = householdId;
    this.stopWatchingChanges = this.repository.watchChanges(householdId, (change) =>
      this.applyRemoteChange(change),
    );
    await this.reload();
  }

  disconnect(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = undefined;
    this.householdId = null;
    this.mealsByDate.set(new Map());
    this.isLoaded.set(false);
  }

  async showLaterDays(): Promise<void> {
    this.dayCount.update((count) => count + DAYS_PER_STEP);
    await this.reload();
  }

  async showEarlierDays(): Promise<void> {
    this.firstDay.update((first) => addDays(first, -DAYS_PER_STEP));
    this.dayCount.update((count) => count + DAYS_PER_STEP);
    await this.reload();
  }

  /** Plans the meal for `draft.date`, replacing what was there. Updates the shopping list. */
  async save(draft: MealDraft): Promise<void> {
    const householdId = this.householdId;
    if (!householdId) {
      return;
    }
    // Show it right away; the real id arrives with the reload.
    const previous = this.mealsByDate().get(draft.date);
    this.setMeal({ ...draft, id: previous?.id ?? `pending-${draft.date}` });

    await this.runAndReload(() => this.repository.saveMeal(householdId, draft));
  }

  async delete(meal: Meal): Promise<void> {
    this.removeMeal(meal.id);
    await this.runAndReload(() => this.repository.deleteMeal(meal.id));
  }

  private async runAndReload(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch {
      this.syncFailedEvents.next();
    }
    await this.reload();
  }

  private async reload(): Promise<void> {
    const householdId = this.householdId;
    if (!householdId) {
      return;
    }
    const lastDay = addDays(this.firstDay(), this.dayCount() - 1);
    try {
      const meals = await this.repository.loadMeals(householdId, this.firstDay(), lastDay);
      if (householdId === this.householdId) {
        this.mealsByDate.set(new Map(meals.map((meal) => [meal.date, meal])));
        this.isLoaded.set(true);
      }
    } catch {
      this.syncFailedEvents.next();
    }
  }

  private applyRemoteChange(change: RemoteMealChange): void {
    if (change.kind === 'saved') {
      this.setMeal(change.meal);
    } else {
      this.removeMeal(change.mealId);
    }
  }

  private setMeal(meal: Meal): void {
    this.mealsByDate.update((meals) => new Map(meals).set(meal.date, meal));
  }

  private removeMeal(mealId: string): void {
    this.mealsByDate.update(
      (meals) => new Map([...meals].filter(([, meal]) => meal.id !== mealId)),
    );
  }
}
