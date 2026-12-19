import { DestroyRef, DOCUMENT, inject, Service } from '@angular/core';

/** CSS variable with the height the on-screen keyboard covers at the bottom (0 without). */
export const KEYBOARD_INSET_VARIABLE = '--keyboard-inset';

/**
 * How much of the page the keyboard covers. iOS doesn't shrink the page when the
 * keyboard opens; only the visual viewport gets smaller (and may be scrolled).
 */
export function keyboardInset(
  windowHeight: number,
  viewport: { height: number; offsetTop: number },
): number {
  return Math.max(0, Math.round(windowHeight - viewport.height - viewport.offsetTop));
}

/**
 * Keeps `--keyboard-inset` up to date, so elements fixed to the bottom can sit
 * right above the keyboard: `bottom: var(--keyboard-inset)`.
 */
@Service()
export class KeyboardInset {
  private readonly document = inject(DOCUMENT);

  /** Starts measuring until `destroyRef` is destroyed. */
  watch(destroyRef: DestroyRef): void {
    const window = this.document.defaultView;
    const viewport = window?.visualViewport;
    if (!window || !viewport) {
      return;
    }
    const update = () =>
      this.document.documentElement.style.setProperty(
        KEYBOARD_INSET_VARIABLE,
        `${keyboardInset(window.innerHeight, viewport)}px`,
      );

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    update();
    destroyRef.onDestroy(() => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      this.document.documentElement.style.removeProperty(KEYBOARD_INSET_VARIABLE);
    });
  }
}
