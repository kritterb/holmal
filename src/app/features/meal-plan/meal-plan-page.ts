import { Component, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { isMonday, isoWeekNumber } from '../../shared/dates';
import { HouseholdMenu } from '../household/components/household-menu';
import { HouseholdStore } from '../household/household-store';
import { UndoToast } from '../shopping/components/undo-toast';
import { DayCard } from './components/day-card';
import { Meal, MealDraft } from './meal';
import { MealPlanStore } from './meal-plan-store';

const TOAST_DURATION_MS = 4000;

/**
 * The meal plan: a running list of days from today, one lunch each.
 * Planning a meal puts its ingredients on the shopping list automatically.
 */
@Component({
  selector: 'app-meal-plan-page',
  imports: [DayCard, HouseholdMenu, TranslocoPipe, UndoToast],
  templateUrl: './meal-plan-page.html',
})
export class MealPlanPage {
  protected readonly store = inject(MealPlanStore);
  private readonly householdStore = inject(HouseholdStore);
  private readonly transloco = inject(TranslocoService);

  protected readonly language = this.transloco.getActiveLang();
  protected readonly editingDate = signal<string | null>(null);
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
