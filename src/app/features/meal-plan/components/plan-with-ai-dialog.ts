import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { addDays, fromIsoDate } from '../../../shared/dates';
import { MealPreferences } from '../meal-preferences';

export interface PlanWithAiRequest {
  start: string;
  dayCount: number;
  onlyFreeDays: boolean;
  preferences: MealPreferences;
}

type StartOption = 'today' | 'tomorrow' | 'nextMonday';

const DAY_COUNTS = [3, 5, 7] as const;

/**
 * "Mit KI planen": from when, how many days, only free days or all,
 * and what the meals should be like. A native modal <dialog>.
 */
@Component({
  selector: 'app-plan-with-ai-dialog',
  imports: [TranslocoPipe],
  template: `
    <dialog
      #dialog
      class="plan-dialog"
      [attr.aria-label]="'plan.ai.title' | transloco"
      (click)="closeOnBackdropTap($event)"
    >
      <form class="space-y-5 p-5" (submit)="submit($event)">
        <h2 class="text-lg font-semibold">✨ {{ 'plan.ai.title' | transloco }}</h2>

        <fieldset>
          <legend class="mb-2 text-sm text-ink-muted">{{ 'plan.ai.from' | transloco }}</legend>
          <div class="flex flex-wrap gap-2">
            @for (option of startOptions; track option) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="start() === option"
                (click)="start.set(option)"
              >
                {{ 'plan.ai.start.' + option | transloco }}
              </button>
            }
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-2 text-sm text-ink-muted">{{ 'plan.ai.days' | transloco }}</legend>
          <div class="flex flex-wrap gap-2">
            @for (count of dayCounts; track count) {
              <button
                type="button"
                class="chip"
                [attr.aria-pressed]="dayCount() === count"
                (click)="dayCount.set(count)"
              >
                {{ 'plan.ai.dayCount' | transloco: { count } }}
              </button>
            }
          </div>
          <label class="mt-3 flex items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              class="size-5 accent-[var(--color-accent)]"
              [checked]="onlyFreeDays()"
              (change)="onlyFreeDays.set(!onlyFreeDays())"
            />
            {{ 'plan.ai.onlyFreeDays' | transloco }}
          </label>
        </fieldset>

        <fieldset>
          <legend class="mb-2 text-sm text-ink-muted">
            {{ 'plan.ai.preferences' | transloco }}
          </legend>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="preferences().diet === 'vegetarian'"
              (click)="toggleDiet('vegetarian')"
            >
              {{ 'plan.ai.vegetarian' | transloco }}
            </button>
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="preferences().diet === 'vegan'"
              (click)="toggleDiet('vegan')"
            >
              {{ 'plan.ai.vegan' | transloco }}
            </button>
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="preferences().quick"
              (click)="toggle('quick')"
            >
              {{ 'plan.ai.quick' | transloco }}
            </button>
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="preferences().kidFriendly"
              (click)="toggle('kidFriendly')"
            >
              {{ 'plan.ai.kidFriendly' | transloco }}
            </button>
          </div>
          <input
            #wishesInput
            class="text-field mt-3 h-11 bg-canvas"
            maxlength="200"
            [attr.aria-label]="'plan.ai.wishes' | transloco"
            [placeholder]="'plan.ai.wishesPlaceholder' | transloco"
            [value]="preferences().wishes"
            (input)="preferences.set({ ...preferences(), wishes: wishesInput.value })"
          />
        </fieldset>

        <div class="flex items-center justify-end gap-2 pt-1">
          <button type="button" class="text-button text-ink-muted" (click)="close()">
            {{ 'plan.editor.cancel' | transloco }}
          </button>
          <button type="submit" class="primary-button w-auto px-5">
            {{ 'plan.ai.submit' | transloco }}
          </button>
        </div>
      </form>
    </dialog>
  `,
  styles: `
    .plan-dialog {
      width: calc(100% - 1.5rem);
      max-width: 34rem;
      margin: auto auto calc(env(safe-area-inset-bottom) + 0.75rem);
      border-radius: 1.25rem;
      background: var(--color-surface-raised);
      color: var(--color-ink);
      box-shadow: 0 20px 40px rgb(0 0 0 / 0.5);
    }
    .plan-dialog::backdrop {
      background: rgb(0 0 0 / 0.5);
    }
    .plan-dialog[open] {
      animation: slide-in 160ms ease-out;
    }
    .chip {
      border-radius: 9999px;
      border: 1px solid var(--color-line);
      padding: 0.45rem 0.9rem;
      font-size: 15px;
    }
    .chip[aria-pressed='true'] {
      border-color: var(--color-accent);
      background: var(--color-accent);
      color: var(--color-accent-ink);
      font-weight: 600;
    }
  `,
})
export class PlanWithAiDialog {
  readonly today = input.required<string>();
  readonly initialPreferences = input.required<MealPreferences>();

  readonly planRequested = output<PlanWithAiRequest>();

  protected readonly startOptions: StartOption[] = ['today', 'tomorrow', 'nextMonday'];
  protected readonly dayCounts = DAY_COUNTS;

  protected readonly start = signal<StartOption>('today');
  protected readonly dayCount = signal<number>(5);
  protected readonly onlyFreeDays = signal(true);
  protected readonly preferences = signal<MealPreferences>({
    diet: 'any',
    quick: false,
    kidFriendly: false,
    wishes: '',
  });

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.preferences.set(this.initialPreferences());
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected toggleDiet(diet: 'vegetarian' | 'vegan'): void {
    this.preferences.update((current) => ({
      ...current,
      diet: current.diet === diet ? 'any' : diet,
    }));
  }

  protected toggle(option: 'quick' | 'kidFriendly'): void {
    this.preferences.update((current) => ({ ...current, [option]: !current[option] }));
  }

  /** A tap on the dimmed area hits the <dialog> itself; taps on its content hit inner elements. */
  protected closeOnBackdropTap(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.planRequested.emit({
      start: this.startDate(),
      dayCount: this.dayCount(),
      onlyFreeDays: this.onlyFreeDays(),
      preferences: this.preferences(),
    });
    this.close();
  }

  private startDate(): string {
    switch (this.start()) {
      case 'today':
        return this.today();
      case 'tomorrow':
        return addDays(this.today(), 1);
      case 'nextMonday': {
        const daysUntilMonday = (8 - fromIsoDate(this.today()).getDay()) % 7 || 7;
        return addDays(this.today(), daysUntilMonday);
      }
    }
  }
}
