import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Round buttons at the bottom right, within reach of the thumb: "+" jumps into the
 * input at the top, the microphone starts listening right away. They slide away
 * while scrolling down (see hide-on-scroll.ts).
 */
@Component({
  selector: 'app-quick-add-buttons',
  imports: [TranslocoPipe],
  template: `
    @if (canListen()) {
      <button
        type="button"
        class="grid size-14 place-items-center rounded-full shadow-lg shadow-black/40 transition-colors"
        [class.bg-surface-raised]="!isListening()"
        [class.bg-danger-strong]="isListening()"
        [class.text-white]="isListening()"
        [class.animate-pulse]="isListening()"
        [attr.aria-label]="(isListening() ? 'addItem.stopListening' : 'addItem.speak') | transloco"
        [attr.aria-pressed]="isListening()"
        (click)="listenToggled.emit()"
      >
        <svg
          class="size-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0m6 6v3"
          />
        </svg>
      </button>
    }
    <button
      type="button"
      class="grid size-14 place-items-center rounded-full bg-accent text-accent-ink shadow-lg shadow-black/40"
      [attr.aria-label]="'addItem.inputLabel' | transloco"
      (click)="addRequested.emit()"
    >
      <svg
        class="size-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        aria-hidden="true"
      >
        <path stroke-linecap="round" d="M12 5v14M5 12h14" />
      </svg>
    </button>
  `,
  host: {
    class: 'flex gap-3 transition duration-200 ease-out',
    '[class.translate-y-24]': 'isHidden()',
    '[class.opacity-0]': 'isHidden()',
    // Hidden buttons must not be tapped or focused.
    '[attr.inert]': "isHidden() ? '' : null",
  },
})
export class QuickAddButtons {
  readonly canListen = input(false);
  readonly isListening = input(false);
  /** Slid out of view, e.g. while scrolling down. */
  readonly isHidden = input(false);

  readonly addRequested = output();
  readonly listenToggled = output();
}
