import { DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { fromIsoDate } from '../../../shared/dates';
import { Meal, MealDraft } from '../meal';
import { MealEditor } from './meal-editor';

/** One day of the plan: the planned lunch, or an invitation to plan one. */
@Component({
  selector: 'app-day-card',
  imports: [DatePipe, MealEditor, TranslocoPipe],
  template: `
    <article class="rounded-2xl bg-surface px-4 py-3" [class.opacity-60]="isPast()">
      <header class="flex items-baseline justify-between gap-2">
        <h3 class="text-sm font-semibold" [class.text-accent]="dayLabelKey() === 'plan.today'">
          @if (dayLabelKey(); as key) {
            {{ key | transloco }} ·
          }
          {{ asDate() | date: 'EEEE, d. MMMM' : undefined : language() }}
        </h3>
        @if (!isEditing() && meal(); as plannedMeal) {
          <button
            type="button"
            class="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center text-ink-muted"
            [attr.aria-label]="'plan.editMeal' | transloco: { title: plannedMeal.title }"
            (click)="editRequested.emit()"
          >
            <svg
              class="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M16.86 3.49a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04l-4 1 1-4L16.86 3.49Z"
              />
            </svg>
          </button>
        }
      </header>

      @if (isEditing()) {
        <app-meal-editor
          class="mt-3 block"
          [date]="date()"
          [meal]="meal()"
          (saved)="saved.emit($event)"
          (deleted)="deleted.emit()"
          (cancelled)="editCancelled.emit()"
        />
      } @else if (meal(); as meal) {
        <p class="mt-1 text-[17px] leading-snug font-medium">{{ meal.title }}</p>
        @if (meal.description) {
          <p class="mt-0.5 text-sm text-ink-muted">{{ meal.description }}</p>
        }
        @if (meal.ingredients.length > 0) {
          <p class="mt-1.5 text-sm">
            <span class="text-ink-muted">{{ 'plan.toShoppingList' | transloco }}:</span>
            {{ meal.ingredients.join(', ') }}
          </p>
        }
        @if (meal.pantryItems.length > 0) {
          <p class="text-sm">
            <span class="text-ink-muted">{{ 'plan.fromPantry' | transloco }}:</span>
            {{ meal.pantryItems.join(', ') }}
          </p>
        }
      } @else {
        <button
          type="button"
          class="mt-1 flex w-full items-center gap-2 py-1.5 text-left text-ink-muted"
          (click)="editRequested.emit()"
        >
          <span class="text-accent">＋</span> {{ 'plan.planMeal' | transloco }}
        </button>
      }
    </article>
  `,
})
export class DayCard {
  readonly date = input.required<string>();
  readonly meal = input<Meal | null>(null);
  readonly today = input.required<string>();
  readonly isEditing = input(false);
  readonly language = input('de');

  readonly editRequested = output();
  readonly editCancelled = output();
  readonly saved = output<MealDraft>();
  readonly deleted = output();

  protected readonly asDate = computed(() => fromIsoDate(this.date()));
  protected readonly isPast = computed(() => this.date() < this.today());

  /** "Heute" / "Morgen" in front of the date, otherwise nothing. */
  protected readonly dayLabelKey = computed(() => {
    const daysFromToday = Math.round(
      (fromIsoDate(this.date()).getTime() - fromIsoDate(this.today()).getTime()) / 86_400_000,
    );
    if (daysFromToday === 0) {
      return 'plan.today';
    }
    return daysFromToday === 1 ? 'plan.tomorrow' : null;
  });
}
