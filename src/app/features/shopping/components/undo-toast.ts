import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Short feedback after an action, optionally with an undo button. */
@Component({
  selector: 'app-undo-toast',
  imports: [TranslocoPipe],
  template: `
    <div
      class="flex items-center gap-3 rounded-2xl bg-surface-raised py-2 pr-2 pl-4 shadow-lg shadow-black/40"
      role="status"
      aria-live="polite"
    >
      <span class="flex-1 text-[15px]">{{ message() }}</span>
      @if (canUndo()) {
        <button
          type="button"
          class="rounded-xl px-3 py-2 font-semibold text-accent"
          (click)="undo.emit()"
        >
          {{ 'toast.undo' | transloco }}
        </button>
      }
    </div>
  `,
})
export class UndoToast {
  readonly message = input.required<string>();
  readonly canUndo = input(false);
  readonly undo = output();
}
