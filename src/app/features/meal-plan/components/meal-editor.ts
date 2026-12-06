import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  input,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Meal, MealDraft } from '../meal';
import { splitIngredients } from '../pantry-staples';

/**
 * Enter or change the meal of a day. Ingredients are typed as free text;
 * a preview shows what goes on the shopping list and what counts as pantry.
 */
@Component({
  selector: 'app-meal-editor',
  imports: [TranslocoPipe],
  template: `
    <form class="space-y-3" (submit)="save($event)">
      <label class="block">
        <span class="mb-1 block text-xs text-ink-muted">{{
          'plan.editor.titleLabel' | transloco
        }}</span>
        <input
          #titleInput
          class="text-field h-11 bg-canvas"
          maxlength="120"
          enterkeyhint="next"
          [placeholder]="'plan.editor.titlePlaceholder' | transloco"
          [value]="title()"
          (input)="title.set(titleInput.value)"
        />
      </label>

      <label class="block">
        <span class="mb-1 block text-xs text-ink-muted">{{
          'plan.editor.ingredientsLabel' | transloco
        }}</span>
        <textarea
          #ingredientsInput
          class="text-field min-h-24 resize-y bg-canvas py-2.5 leading-snug"
          [placeholder]="'plan.editor.ingredientsPlaceholder' | transloco"
          [value]="ingredientsText()"
          (input)="ingredientsText.set(ingredientsInput.value)"
        ></textarea>
      </label>

      @if (split().shopping.length > 0 || split().pantry.length > 0) {
        <div class="space-y-1 text-sm">
          @if (split().shopping.length > 0) {
            <p>
              <span class="text-ink-muted">{{ 'plan.toShoppingList' | transloco }}:</span>
              {{ split().shopping.join(', ') }}
            </p>
          }
          @if (split().pantry.length > 0) {
            <p>
              <span class="text-ink-muted">{{ 'plan.fromPantry' | transloco }}:</span>
              {{ split().pantry.join(', ') }}
            </p>
          }
        </div>
      }

      <div class="flex items-center justify-between pt-1">
        @if (meal()) {
          <button type="button" class="text-button -ml-2 text-danger" (click)="deleted.emit()">
            {{ 'plan.editor.delete' | transloco }}
          </button>
        } @else {
          <span></span>
        }
        <div class="flex gap-1">
          <button type="button" class="text-button text-ink-muted" (click)="cancelled.emit()">
            {{ 'plan.editor.cancel' | transloco }}
          </button>
          <button type="submit" class="text-button" [disabled]="!title().trim()">
            {{ 'plan.editor.save' | transloco }}
          </button>
        </div>
      </div>
    </form>
  `,
})
export class MealEditor implements OnInit {
  readonly date = input.required<string>();
  /** The meal being changed, or null when planning a new one. */
  readonly meal = input<Meal | null>(null);

  readonly saved = output<MealDraft>();
  readonly deleted = output();
  readonly cancelled = output();

  protected readonly title = signal('');
  protected readonly ingredientsText = signal('');
  protected readonly split = computed(() => splitIngredients(this.ingredientsText()));

  private readonly titleInput = viewChild.required<ElementRef<HTMLInputElement>>('titleInput');

  constructor() {
    // Ready to type right away (on iOS the keyboard may still need a tap into the field).
    afterNextRender(() => this.titleInput().nativeElement.focus());
  }

  ngOnInit(): void {
    const meal = this.meal();
    if (meal) {
      this.title.set(meal.title);
      this.ingredientsText.set([...meal.ingredients, ...meal.pantryItems].join(', '));
    }
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (!this.title().trim()) {
      return;
    }
    this.saved.emit({
      date: this.date(),
      title: this.title().trim(),
      description: this.meal()?.description ?? null,
      ingredients: this.split().shopping,
      pantryItems: this.split().pantry,
      source: 'manual',
    });
  }
}
