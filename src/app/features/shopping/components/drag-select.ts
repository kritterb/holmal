import { DOCUMENT, Directive, inject, input, output } from '@angular/core';

export interface DragSelectChange {
  itemId: string;
  selected: boolean;
}

/**
 * Select several items by sliding a finger over their selection circles,
 * like in the iPhone Photos app.
 *
 * Put it on a container; the circles inside it mark themselves with
 * `data-select-handle` and `data-item-id`. Only the circles react (and don't
 * scroll), so the rest of the list still scrolls as usual.
 *
 * The first circle decides the direction: starting on an unselected item selects
 * everything you slide over, starting on a selected one deselects.
 */
@Directive({
  selector: '[appDragSelect]',
  host: {
    '(pointerdown)': 'start($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'stop()',
    '(pointercancel)': 'stop()',
  },
})
export class DragSelect {
  readonly selectedIds = input.required<ReadonlySet<string>>();
  readonly dragSelected = output<DragSelectChange>();

  private readonly document = inject(DOCUMENT);

  private isDragging = false;
  private selectsWhileDragging = true;
  private readonly visitedIds = new Set<string>();

  protected start(event: PointerEvent): void {
    const itemId = this.itemIdAt(event.target);
    if (!itemId) {
      return;
    }
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);

    this.isDragging = true;
    this.selectsWhileDragging = !this.selectedIds().has(itemId);
    this.visitedIds.clear();
    this.visit(itemId);
  }

  protected move(event: PointerEvent): void {
    if (!this.isDragging) {
      return;
    }
    // With pointer capture, event.target stays the first circle; ask what is under the finger now.
    const itemId = this.itemIdAt(this.document.elementFromPoint(event.clientX, event.clientY));
    if (itemId) {
      this.visit(itemId);
    }
  }

  protected stop(): void {
    this.isDragging = false;
  }

  private visit(itemId: string): void {
    if (this.visitedIds.has(itemId)) {
      return;
    }
    this.visitedIds.add(itemId);
    this.dragSelected.emit({ itemId, selected: this.selectsWhileDragging });
  }

  private itemIdAt(target: EventTarget | null): string | null {
    const handle =
      target instanceof Element ? target.closest<HTMLElement>('[data-select-handle]') : null;
    return handle?.dataset['itemId'] ?? null;
  }
}
