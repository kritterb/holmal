import { Component, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { ShoppingItem } from '../shopping-item';
import { ItemRow } from './item-row';

/**
 * Checked-off items below the open list. Can be collapsed and emptied;
 * tapping an item puts it back on the list.
 */
@Component({
  selector: 'app-done-section',
  imports: [ItemRow, TranslocoPipe],
  template: `
    <section class="pt-6">
      <div class="flex items-center justify-between">
        <h2>
          <button
            type="button"
            class="flex items-center gap-1.5 px-2 py-2 text-xs font-semibold tracking-wider text-ink-muted uppercase"
            aria-controls="done-items"
            [attr.aria-expanded]="isExpanded()"
            (click)="isExpanded.set(!isExpanded())"
          >
            {{ 'shoppingList.doneHeading' | transloco: { count: items().length } }}
            <svg
              class="size-4 transition-transform"
              [class.-rotate-90]="!isExpanded()"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </h2>
        @if (isExpanded() && !isSelecting()) {
          <button type="button" class="text-button text-sm" (click)="clearRequested.emit()">
            {{ 'shoppingList.clearDone' | transloco }}
          </button>
        }
      </div>

      @if (isExpanded()) {
        <ul id="done-items" class="space-y-1.5 opacity-80">
          @for (item of items(); track item.id) {
            <li animate.enter="item-enter" animate.leave="item-leave">
              <app-item-row
                [item]="item"
                [isSelecting]="isSelecting()"
                [isSelected]="selectedIds().has(item.id)"
                (selectionToggled)="selectionToggled.emit(item.id)"
                (doneToggled)="itemReopened.emit(item.id)"
                (renamed)="itemRenamed.emit({ itemId: item.id, newName: $event })"
                (removed)="itemRemoved.emit(item)"
              />
            </li>
          }
        </ul>
      }
    </section>
  `,
})
export class DoneSection {
  readonly items = input.required<ShoppingItem[]>();
  readonly isSelecting = input(false);
  readonly selectedIds = input<ReadonlySet<string>>(new Set());

  readonly itemReopened = output<string>();
  readonly itemRenamed = output<{ itemId: string; newName: string }>();
  readonly itemRemoved = output<ShoppingItem>();
  readonly selectionToggled = output<string>();
  readonly clearRequested = output();

  protected readonly isExpanded = signal(true);
}
