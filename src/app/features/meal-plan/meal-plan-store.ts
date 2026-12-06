import { computed, inject, Service, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { StopWatching } from '../../core/data/stop-watching';
import { addDays, dateRange, toIsoDate } from '../../shared/dates';
import { MealRepository, RemoteMealChange } from './data/meal-repository';
import { MealSuggestionRepository, SuggestOutcome } from './data/meal-suggestion-repository';
import { Meal, MealDraft } from './meal';
import { DEFAULT_MEAL_PREFERENCES, MealPreferences } from './meal-preferences';

export interface PlanDay {
  date: string;
  meal: Meal | null;
}

const INITIAL_DAY_COUNT = 14;
const DAYS_PER_STEP = 7;
const PREFERENCES_KEY = 'holmal.mealPreferences';
/** Live updates come without the shopping list status; reload it shortly after. */
const STATUS_RELOAD_DELAY_MS = 500;

/**
 * The meal plan as a running list of days, starting today.
 * Earlier and later days can be added to the view step by step.
 * Meals are planned by hand or suggested by the AI.
 */
@Service()
export class MealPlanStore {
  private readonly repository = inject(MealRepository);
  private readonly suggestionRepository = inject(MealSuggestionRepository);

  private readonly mealsByDate = signal<ReadonlyMap<string, Meal>>(new Map());
  private readonly firstDay = signal(toIsoDate(new Date()));
  private readonly dayCount = signal(INITIAL_DAY_COUNT);
  private readonly syncFailedEvents = new Subject<void>();
  private readonly suggestionProblemEvents = new Subject<Exclude<SuggestOutcome, 'planned'>>();
  private readonly datesBeingSuggested = signal<ReadonlySet<string>>(new Set());

  private householdId: string | null = null;
  private stopWatchingChanges?: StopWatching;
  private statusReloadTimer?: ReturnType<typeof setTimeout>;

  readonly today = toIsoDate(new Date());

  /** Saved on this device, so the family doesn't have to pick them every time. */
  readonly preferences = signal<MealPreferences>(loadPreferences());

  /** Days the AI is working on right now. */
  readonly suggestingDates = this.datesBeingSuggested.asReadonly();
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

  /** Emits when the AI could not make suggestions (limit reached, not reachable, ...). */
  readonly suggestionProblems = this.suggestionProblemEvents.asObservable();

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
    clearTimeout(this.statusReloadTimer);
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
    this.setMeal({ ...draft, id: previous?.id ?? `pending-${draft.date}`, listStatus: {} });

    await this.runAndReload(() => this.repository.saveMeal(householdId, draft));
  }

  updatePreferences(preferences: MealPreferences): void {
    this.preferences.set(preferences);
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  }

  /** The days from `start` (`count` days long) that have no meal yet. */
  freeDates(start: string, count: number): string[] {
    return dateRange(start, count).filter((date) => !this.mealsByDate().has(date));
  }

  /**
   * Lets the AI plan the given days, replacing what is there. For a single day,
   * the current meal is passed as "rejected", so a new suggestion is really new.
   * `preferences` defaults to the household's usual ones; a day can override them.
   */
  async suggest(
    dates: string[],
    language: string,
    preferences: MealPreferences = this.preferences(),
  ): Promise<void> {
    const householdId = this.householdId;
    if (!householdId || dates.length === 0) {
      return;
    }
    const avoidTitles = dates.flatMap((date) => this.mealsByDate().get(date)?.title ?? []);

    this.datesBeingSuggested.update((being) => new Set([...being, ...dates]));
    try {
      const outcome = await this.suggestionRepository.suggest({
        householdId,
        dates,
        preferences,
        avoidTitles,
        language,
      });
      if (outcome !== 'planned') {
        this.suggestionProblemEvents.next(outcome);
      }
      await this.reload();
    } catch {
      this.suggestionProblemEvents.next('failed');
    } finally {
      this.datesBeingSuggested.update(
        (being) => new Set([...being].filter((date) => !dates.includes(date))),
      );
    }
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
      clearTimeout(this.statusReloadTimer);
      this.statusReloadTimer = setTimeout(() => void this.reload(), STATUS_RELOAD_DELAY_MS);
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

function loadPreferences(): MealPreferences {
  try {
    const stored = JSON.parse(
      localStorage.getItem(PREFERENCES_KEY) ?? '{}',
    ) as Partial<MealPreferences>;
    return { ...DEFAULT_MEAL_PREFERENCES, ...stored };
  } catch {
    return DEFAULT_MEAL_PREFERENCES;
  }
}
