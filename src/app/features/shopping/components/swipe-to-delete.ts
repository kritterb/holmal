import { computed, DestroyRef, Directive, ElementRef, inject, output, signal } from '@angular/core';

/** How far (share of the row width) the row must be dragged before letting go deletes it. */
const DELETE_THRESHOLD = 0.4;

/** Movement in px before we decide whether the user swipes sideways or scrolls. */
const DIRECTION_LOCK_DISTANCE = 8;

const SNAP_DURATION_MS = 200;

type SwipeDirection = 'undecided' | 'horizontal' | 'vertical';

/**
 * Lets the user drag an element to the left; past the threshold it slides out
 * and `swipedAway` fires. Vertical drags are left to the browser for scrolling.
 *
 * Exposed as `#swipe="swipe"` so the template can react to the drag
 * (e.g. reveal a trash icon behind the row).
 */
@Directive({
  selector: '[appSwipeToDelete]',
  exportAs: 'swipe',
  host: {
    style: 'touch-action: pan-y',
    '[style.transform]': 'transform()',
    '[style.transition]': 'transition()',
    '(pointerdown)': 'startDrag($event)',
    '(pointermove)': 'drag($event)',
    '(pointerup)': 'endDrag()',
    '(pointercancel)': 'snapBack()',
  },
})
export class SwipeToDelete {
  readonly swipedAway = output();

  /** Current horizontal shift in px; 0 or negative (left). */
  readonly offset = signal(0);
  readonly isDragging = signal(false);
  readonly isPastThreshold = computed(() => -this.offset() > this.rowWidth * DELETE_THRESHOLD);

  protected readonly transform = computed(() => `translateX(${this.offset()}px)`);
  /** Follow the finger exactly while dragging; animate only the snap back or slide out. */
  protected readonly transition = computed(() =>
    this.isDragging() ? 'none' : `transform ${SNAP_DURATION_MS}ms ease-out`,
  );

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private rowWidth = 0;
  private startX = 0;
  private startY = 0;
  private direction: SwipeDirection = 'undecided';
  private didSwipe = false;

  constructor() {
    // A swipe ends with a click on the row; it must not also check the item off.
    const swallowClickAfterSwipe = (event: MouseEvent) => {
      if (this.didSwipe) {
        event.stopPropagation();
        this.didSwipe = false;
      }
    };
    this.element.addEventListener('click', swallowClickAfterSwipe, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      this.element.removeEventListener('click', swallowClickAfterSwipe, { capture: true }),
    );
  }

  protected startDrag(event: PointerEvent): void {
    this.rowWidth = this.element.offsetWidth;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.direction = 'undecided';
    this.didSwipe = false;
    this.isDragging.set(true);
  }

  protected drag(event: PointerEvent): void {
    if (!this.isDragging()) {
      return;
    }
    const deltaX = event.clientX - this.startX;
    const deltaY = event.clientY - this.startY;

    if (this.direction === 'undecided') {
      this.direction = this.detectDirection(deltaX, deltaY);
      if (this.direction === 'horizontal') {
        this.element.setPointerCapture(event.pointerId);
      }
    }

    if (this.direction === 'horizontal') {
      this.didSwipe = true;
      this.offset.set(Math.min(0, deltaX));
    }
  }

  protected endDrag(): void {
    if (!this.isDragging()) {
      return;
    }
    this.isDragging.set(false);

    if (this.isPastThreshold()) {
      this.slideOut();
    } else {
      this.snapBack();
    }
  }

  protected snapBack(): void {
    this.isDragging.set(false);
    this.offset.set(0);
  }

  private slideOut(): void {
    this.offset.set(-this.rowWidth);
    setTimeout(() => this.swipedAway.emit(), SNAP_DURATION_MS);
  }

  private detectDirection(deltaX: number, deltaY: number): SwipeDirection {
    if (Math.abs(deltaX) < DIRECTION_LOCK_DISTANCE && Math.abs(deltaY) < DIRECTION_LOCK_DISTANCE) {
      return 'undecided';
    }
    return Math.abs(deltaX) > Math.abs(deltaY) ? 'horizontal' : 'vertical';
  }
}
