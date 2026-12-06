import { Component, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { MealPreferences } from '../meal-preferences';

/** Chips for vegetarian / vegan / quick / kid-friendly plus a free-text wishes field. */
@Component({
  selector: 'app-preference-picker',
  imports: [TranslocoPipe],
  template: `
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
  `,
  styles: `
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
  host: { class: 'block' },
})
export class PreferencePicker {
  readonly preferences = model.required<MealPreferences>();

  protected toggleDiet(diet: 'vegetarian' | 'vegan'): void {
    this.preferences.update((current) => ({
      ...current,
      diet: current.diet === diet ? 'any' : diet,
    }));
  }

  protected toggle(option: 'quick' | 'kidFriendly'): void {
    this.preferences.update((current) => ({ ...current, [option]: !current[option] }));
  }
}
