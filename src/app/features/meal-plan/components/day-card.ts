import { DatePipe } from '@angular/common';
import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { fromIsoDate } from '../../../shared/dates';
import { IngredientStatus, ingredientStatus, Meal, MealDraft } from '../meal';
import { MealPreferences } from '../meal-preferences';
import { MealEditor } from './meal-editor';
import { PreferencePicker } from './preference-picker';

/** One day of the plan: the planned lunch, or an invitation to plan one. */
@Component({
  selector: 'app-day-card',
  imports: [DatePipe, MealEditor, PreferencePicker, TranslocoPipe],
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
          <div class="-mt-1 -mr-2 flex shrink-0">
            <button
              type="button"
              class="grid size-10 place-items-center text-ink-muted"
              [attr.aria-label]="
                'plan.ai.newSuggestionFor' | transloco: { title: plannedMeal.title }
              "
              [attr.aria-expanded]="isShowingOptions()"
              (click)="optionsToggled.emit()"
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
                  d="M20 11a8 8 0 0 0-14.9-3.9L4 9m0-5v5h5M4 13a8 8 0 0 0 14.9 3.9L20 15m0 5v-5h-5"
                />
              </svg>
            </button>
            <button
              type="button"
              class="grid size-10 place-items-center text-ink-muted"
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
          </div>
        }
      </header>

      @if (isSuggesting()) {
        <p class="mt-2 animate-pulse py-1.5 text-ink-muted">
          ✨ {{ 'plan.ai.thinking' | transloco }}
        </p>
      } @else if (isEditing()) {
        <app-meal-editor
          class="mt-3 block"
          [date]="date()"
          [meal]="meal()"
          (saved)="saved.emit($event)"
          (deleted)="deleted.emit()"
          (cancelled)="editCancelled.emit()"
        />
      } @else if (meal(); as meal) {
        <p class="mt-1 text-[17px] leading-snug font-medium">
          {{ meal.title }}
          @if (meal.source === 'ai') {
            <span
              class="ml-1 text-sm"
              [attr.aria-label]="'plan.ai.suggestedByAi' | transloco"
              role="img"
              >✨</span
            >
          }
        </p>
        @if (meal.description) {
          <p class="mt-0.5 text-sm text-ink-muted">{{ meal.description }}</p>
        }
        @if (meal.ingredients.length > 0) {
          <p class="mt-1.5 text-sm">
            <span class="text-ink-muted">{{ ('plan.toShoppingList' | transloco) + ': ' }}</span>
            <!-- Separators are text, because Angular drops whitespace between elements. -->
            @for (ingredient of meal.ingredients; track ingredient; let last = $last) {
              @switch (statusOf(meal, ingredient)) {
                @case ('bought') {
                  <span class="text-ink-muted">{{ ingredient }}</span>
                  <span
                    class="text-success"
                    role="img"
                    [attr.aria-label]="'plan.status.bought' | transloco"
                    >{{ ' ✓' }}</span
                  >
                }
                @case ('not-on-list') {
                  <span
                    class="text-ink-muted line-through"
                    [attr.aria-label]="'plan.status.notOnList' | transloco: { name: ingredient }"
                    >{{ ingredient }}</span
                  >
                }
                @default {
                  <span>{{ ingredient }}</span>
                }
              }
              @if (!last) {
                <span>{{ ', ' }}</span>
              }
            }
          </p>
        }
        @if (meal.pantryItems.length > 0) {
          <p class="text-sm">
            <span class="text-ink-muted">{{ 'plan.fromPantry' | transloco }}:</span>
            {{ meal.pantryItems.join(', ') }}
          </p>
        }
      } @else {
        <div class="mt-1 flex items-center gap-2">
          <button
            type="button"
            class="flex flex-1 items-center gap-2 py-1.5 text-left text-ink-muted"
            (click)="editRequested.emit()"
          >
            <span class="text-accent">＋</span> {{ 'plan.planMeal' | transloco }}
          </button>
          <button
            type="button"
            class="shrink-0 rounded-full border border-line px-3 py-1.5 text-sm"
            (click)="suggestionRequested.emit(defaultPreferences())"
          >
            ✨ {{ 'plan.ai.suggest' | transloco }}
          </button>
        </div>
      }

      @if (isShowingOptions()) {
        <!-- Preferences for this day only; stays open so you can ask again with one tap. -->
        <div class="mt-3 rounded-xl bg-canvas/60 p-3">
          <p class="mb-2 text-sm text-ink-muted">{{ 'plan.ai.optionsForThisDay' | transloco }}</p>
          <app-preference-picker [(preferences)]="dayPreferences" />
          <div class="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              class="text-button text-ink-muted"
              (click)="optionsToggled.emit()"
            >
              {{ 'plan.ai.closeOptions' | transloco }}
            </button>
            <button
              type="button"
              class="primary-button h-10 w-auto px-4 text-[15px]"
              [disabled]="isSuggesting()"
              (click)="suggestionRequested.emit(dayPreferences())"
            >
              {{ 'plan.ai.newSuggestion' | transloco }}
            </button>
          </div>
        </div>
      }
    </article>
  `,
})
export class DayCard {
  readonly date = input.required<string>();
  readonly meal = input<Meal | null>(null);
  readonly today = input.required<string>();
  readonly isEditing = input(false);
  /** The AI is coming up with a meal for this day. */
  readonly isSuggesting = input(false);
  /** The options bar for a new suggestion is open. */
  readonly isShowingOptions = input(false);
  /** The household's usual preferences; changes in the options bar apply to this day only. */
  readonly defaultPreferences = input.required<MealPreferences>();
  readonly language = input('de');

  readonly editRequested = output();
  readonly suggestionRequested = output<MealPreferences>();
  readonly optionsToggled = output();
  readonly editCancelled = output();
  readonly saved = output<MealDraft>();
  readonly deleted = output();

  protected readonly dayPreferences = linkedSignal(() => this.defaultPreferences());
  protected readonly asDate = computed(() => fromIsoDate(this.date()));
  protected readonly isPast = computed(() => this.date() < this.today());

  /** Past meals never touched the list, so they show no status. */
  protected statusOf(meal: Meal, ingredient: string): IngredientStatus {
    return this.isPast() ? 'open' : ingredientStatus(meal, ingredient);
  }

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
