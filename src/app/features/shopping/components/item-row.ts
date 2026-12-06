import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { fromIsoDate } from '../../../shared/dates';
import { ShoppingItem } from '../shopping-item';
import { SwipeToDelete } from './swipe-to-delete';

const TRASH_ICON_PATH =
  'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3';

/**
 * One item on the list.
 * - Tap: check it off, or put a done item back on the list.
 * - Swipe left: delete (trash icon appears behind the row).
 * - Pencil: edit the text in place; Enter or tapping elsewhere saves, Escape cancels.
 *   Edit mode also has a delete button, for users who can't swipe.
 * - Selection mode: tap (or slide over the circles) to select several items.
 */
@Component({
  selector: 'app-item-row',
  imports: [DatePipe, SwipeToDelete, TranslocoPipe],
  template: `
    <div
      class="relative flex min-h-14 items-center overflow-hidden rounded-2xl"
      [class.bg-surface]="isEditing()"
      [class.ring-2]="isEditing()"
      [class.ring-accent]="isEditing()"
    >
      @if (isEditing()) {
        <input
          #nameInput
          class="min-w-0 flex-1 bg-transparent py-3 pl-[3.25rem] text-[17px] outline-none focus-visible:outline-none"
          [attr.aria-label]="'item.editInput' | transloco"
          enterkeyhint="done"
          [value]="item().name"
          (keydown.enter)="saveName(nameInput.value)"
          (keydown.escape)="cancelEditing()"
          (blur)="saveName(nameInput.value)"
        />
        <button
          type="button"
          class="grid size-14 shrink-0 place-items-center text-danger"
          [attr.aria-label]="'item.delete' | transloco: { name: item().name }"
          (pointerdown)="keepFocusOnInput($event)"
          (click)="removed.emit()"
        >
          <svg
            class="size-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="trashIconPath" />
          </svg>
        </button>
      } @else if (isSelecting()) {
        <!-- Selection mode: the circle reacts to sliding over several rows (see DragSelect). -->
        <div
          class="relative flex w-full items-center rounded-2xl bg-surface"
          [class.ring-2]="isSelected()"
          [class.ring-accent]="isSelected()"
        >
          <span
            data-select-handle
            [attr.data-item-id]="item().id"
            class="grid h-14 w-14 shrink-0 touch-none place-items-center"
            aria-hidden="true"
          >
            <span
              class="grid size-6 place-items-center rounded-full border-2"
              [class.border-accent]="isSelected()"
              [class.bg-accent]="isSelected()"
              [class.text-accent-ink]="isSelected()"
              [class.border-line]="!isSelected()"
            >
              @if (isSelected()) {
                <svg
                  class="size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              }
            </span>
          </span>
          <button
            type="button"
            class="flex min-h-14 flex-1 items-center py-3 pr-4 text-left text-[17px] leading-snug"
            [class.text-ink-muted]="item().isDone"
            [class.line-through]="item().isDone"
            [attr.aria-pressed]="isSelected()"
            [attr.aria-label]="'item.select' | transloco: { name: item().name }"
            (click)="selectionToggled.emit()"
          >
            {{ item().name }}
          </button>
        </div>
      } @else {
        <!-- Revealed behind the row while it is swiped to the left. -->
        <div
          class="absolute inset-0 flex items-center justify-end rounded-2xl bg-danger-strong pr-5 text-white"
          [class.invisible]="swipe.offset() === 0"
          aria-hidden="true"
        >
          <svg
            class="size-6 transition-transform duration-150"
            [class.scale-125]="swipe.isPastThreshold()"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="trashIconPath" />
          </svg>
        </div>

        <div
          appSwipeToDelete
          #swipe="swipe"
          class="relative flex w-full items-center rounded-2xl bg-surface"
          (swipedAway)="removed.emit()"
        >
          @if (isNew()) {
            <!-- Marks items added by others or the meal plan since the last visit. -->
            <span
              class="absolute inset-y-2.5 left-0 w-1 rounded-r-full bg-accent"
              [attr.aria-label]="'item.new' | transloco"
              role="img"
            ></span>
          }
          <button
            type="button"
            class="flex min-h-14 flex-1 items-center gap-3.5 py-3 pl-4 text-left"
            [attr.aria-label]="
              (item().isDone ? 'item.reopen' : 'item.checkOff') | transloco: { name: item().name }
            "
            (click)="doneToggled.emit()"
          >
            @if (item().isDone) {
              <span
                class="grid size-6 shrink-0 place-items-center rounded-full bg-ink-muted/40 text-canvas"
                aria-hidden="true"
              >
                <svg
                  class="size-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="3"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </span>
              <span class="flex-1 text-[17px] leading-snug text-ink-muted line-through">{{
                item().name
              }}</span>
            } @else {
              <span
                class="size-6 shrink-0 rounded-full border-2 border-ink-muted/50"
                aria-hidden="true"
              ></span>
              <span class="min-w-0 flex-1">
                <span class="block text-[17px] leading-snug">{{ item().name }}</span>
                @if (item().neededFor.length > 0) {
                  <span class="block truncate text-xs text-ink-muted">
                    {{ 'item.neededFor' | transloco }}
                    @for (meal of item().neededFor; track meal.date; let last = $last) {
                      {{ meal.title }} · {{ asDate(meal.date) | date: 'EEE' : undefined : language
                      }}{{ last ? '' : ',' }}
                    }
                  </span>
                }
              </span>
            }
          </button>
          <button
            type="button"
            class="grid size-14 shrink-0 place-items-center text-ink-muted"
            [attr.aria-label]="'item.edit' | transloco: { name: item().name }"
            (click)="startEditing()"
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
    </div>
  `,
})
export class ItemRow {
  readonly item = input.required<ShoppingItem>();
  /** Added by someone else or the meal plan since the last visit. */
  readonly isNew = input(false);
  /** Selection mode: tapping selects instead of checking off; no swipe or edit. */
  readonly isSelecting = input(false);
  readonly isSelected = input(false);

  readonly doneToggled = output();
  readonly renamed = output<string>();
  readonly removed = output();
  readonly selectionToggled = output();

  protected readonly isEditing = signal(false);
  protected readonly trashIconPath = TRASH_ICON_PATH;

  protected readonly language = inject(TranslocoService).getActiveLang();
  protected readonly asDate = fromIsoDate;

  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected startEditing(): void {
    this.isEditing.set(true);
    // iOS only opens the keyboard when focus() runs directly inside the tap,
    // so the input is rendered right now instead of on the next change detection.
    this.changeDetector.detectChanges();
    this.nameInput()?.nativeElement.focus();
  }

  protected saveName(newName: string): void {
    if (!this.isEditing()) {
      return; // Enter already saved; the following blur has nothing left to do.
    }
    this.isEditing.set(false);
    if (newName.trim() && newName !== this.item().name) {
      this.renamed.emit(newName);
    }
  }

  protected cancelEditing(): void {
    this.isEditing.set(false);
  }

  /** Without this, the input loses focus (and saves) before the delete tap arrives. */
  protected keepFocusOnInput(event: PointerEvent): void {
    event.preventDefault();
  }
}
