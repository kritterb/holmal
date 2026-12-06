import { Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { dateRange, isMonday, isoWeekNumber } from '../../shared/dates';
import { HouseholdMenu } from '../household/components/household-menu';
import { HouseholdStore } from '../household/household-store';
import { UndoToast } from '../shopping/components/undo-toast';
import { DayCard } from './components/day-card';
import { PlanWithAiDialog, PlanWithAiRequest } from './components/plan-with-ai-dialog';
import { SuggestOutcome } from './data/meal-suggestion-repository';
import { Meal, MealDraft } from './meal';
import { MealPreferences } from './meal-preferences';
import { MealPlanStore } from './meal-plan-store';

const TOAST_DURATION_MS = 4000;

const PROBLEM_MESSAGE_KEYS: Record<Exclude<SuggestOutcome, 'planned'>, string> = {
  'daily-limit-reached': 'plan.ai.problems.dailyLimit',
  'ai-unavailable': 'plan.ai.problems.unavailable',
  failed: 'plan.ai.problems.failed',
};

/**
 * The meal plan: a running list of days from today, one lunch each.
 * Meals are entered by hand or suggested by the AI ("Mit KI planen", or per day).
 * Planning a meal puts its ingredients on the shopping list automatically.
 */
@Component({
  selector: 'app-meal-plan-page',
  imports: [DayCard, HouseholdMenu, PlanWithAiDialog, TranslocoPipe, UndoToast],
  templateUrl: './meal-plan-page.html',
})
export class MealPlanPage {
  protected readonly store = inject(MealPlanStore);
  private readonly householdStore = inject(HouseholdStore);
  private readonly transloco = inject(TranslocoService);

  protected readonly language = this.transloco.getActiveLang();
  protected readonly editingDate = signal<string | null>(null);
  /** The day whose "new suggestion" options are open. */
  protected readonly optionsOpenDate = signal<string | null>(null);
  protected readonly toastMessage = signal<string | null>(null);
  protected readonly isMonday = isMonday;
  protected readonly isoWeekNumber = isoWeekNumber;

  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const household = this.householdStore.household();
      if (household) {
        void this.store.connect(household.id);
      }
    });

    this.store.syncFailed
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.showToast(this.transloco.translate('toast.syncFailed')));

    this.store.suggestionProblems
      .pipe(takeUntilDestroyed())
      .subscribe((problem) =>
        this.showToast(this.transloco.translate(PROBLEM_MESSAGE_KEYS[problem])),
      );
  }

  protected async planWithAi(request: PlanWithAiRequest): Promise<void> {
    this.store.updatePreferences(request.preferences);
    const dates = request.onlyFreeDays
      ? this.store.freeDates(request.start, request.dayCount)
      : dateRange(request.start, request.dayCount);

    if (dates.length === 0) {
      this.showToast(this.transloco.translate('plan.ai.nothingToPlan'));
      return;
    }
    await this.store.suggest(dates, this.language);
  }

  protected async suggestFor(date: string, preferences: MealPreferences): Promise<void> {
    this.editingDate.set(null);
    await this.store.suggest([date], this.language, preferences);
  }

  protected toggleOptions(date: string): void {
    this.optionsOpenDate.update((openDate) => (openDate === date ? null : date));
  }

  protected async save(draft: MealDraft): Promise<void> {
    this.editingDate.set(null);
    await this.store.save(draft);
    this.showToast(this.transloco.translate('plan.savedToast', { title: draft.title }));
  }

  protected async delete(meal: Meal): Promise<void> {
    this.editingDate.set(null);
    await this.store.delete(meal);
  }

  private showToast(message: string): void {
    clearTimeout(this.toastTimer);
    this.toastMessage.set(message);
    this.toastTimer = setTimeout(() => this.toastMessage.set(null), TOAST_DURATION_MS);
  }
}
