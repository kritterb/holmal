import { Component, DOCUMENT, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Bottom navigation between the main pages (thumb-friendly, like most iPhone apps).
 * Hidden while typing, so the keyboard and the input have the space.
 */
@Component({
  selector: 'app-tab-bar',
  imports: [RouterLink, RouterLinkActive, TranslocoPipe],
  template: `
    <nav
      class="mx-auto flex max-w-xl border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg"
      [attr.aria-label]="'tabs.label' | transloco"
    >
      @for (tab of tabs; track tab.path) {
        <a
          #link="routerLinkActive"
          class="flex h-13 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium"
          [class.text-accent]="link.isActive"
          [class.text-ink-muted]="!link.isActive"
          [routerLink]="tab.path"
          routerLinkActive
          [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page"
        >
          <svg
            class="size-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="tab.iconPath" />
          </svg>
          {{ tab.labelKey | transloco }}
        </a>
      }
    </nav>
  `,
  host: {
    class: 'tab-bar fixed inset-x-0 bottom-0 z-30 block',
    '(document:focusin)': 'updateTypingState()',
    '(document:focusout)': 'updateTypingState()',
  },
})
export class TabBar {
  private readonly document = inject(DOCUMENT);

  protected readonly tabs = [
    {
      path: '/',
      labelKey: 'tabs.shopping',
      // shopping cart
      iconPath:
        'M3 4h2l2.4 10.2a1.5 1.5 0 0 0 1.5 1.1h8.3a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.2M9.5 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
    },
    {
      path: '/plan',
      labelKey: 'tabs.plan',
      // calendar
      iconPath:
        'M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
    },
  ];

  /** Sets `is-typing` on <html>; the CSS hides the bar and gives its space back. */
  protected updateTypingState(): void {
    // On focusout the next element isn't focused yet, so check after the event.
    queueMicrotask(() => {
      const focused = this.document.activeElement;
      const isTyping =
        focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement;
      this.document.documentElement.classList.toggle('is-typing', isTyping);
    });
  }
}
