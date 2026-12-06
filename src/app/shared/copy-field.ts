import { Component, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

const COPIED_HINT_DURATION_MS = 2000;

/** A labelled value with a copy button, e.g. a URL or key to paste into another app. */
@Component({
  selector: 'app-copy-field',
  imports: [TranslocoPipe],
  template: `
    <p class="text-xs text-ink-muted">{{ label() }}</p>
    <div class="mt-1 flex items-center gap-2">
      <code class="min-w-0 flex-1 truncate rounded-lg bg-canvas px-3 py-2 font-mono text-sm">
        {{ value() }}
      </code>
      <button type="button" class="text-button shrink-0 text-sm" (click)="copy()">
        {{ (wasCopied() ? 'common.copied' : 'common.copy') | transloco }}
      </button>
    </div>
  `,
  host: { class: 'block' },
})
export class CopyField {
  readonly label = input.required<string>();
  readonly value = input.required<string>();

  protected readonly wasCopied = signal(false);

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.value());
    this.wasCopied.set(true);
    setTimeout(() => this.wasCopied.set(false), COPIED_HINT_DURATION_MS);
  }
}
