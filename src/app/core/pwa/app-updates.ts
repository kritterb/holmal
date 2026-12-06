import { DOCUMENT, inject, Service } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/** While the app is open, look for a new version this often. */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/**
 * Keeps the installed app up to date without interrupting anyone:
 * - looks for a new version whenever the app comes back to the foreground
 *   (iOS often resumes home-screen apps instead of restarting them)
 *   and every 30 minutes while it is open,
 * - applies a downloaded version the next time the app goes to the background.
 */
@Service()
export class AppUpdates {
  private readonly updates = inject(SwUpdate);
  private readonly document = inject(DOCUMENT);

  private isNewVersionReady = false;

  start(): void {
    if (!this.updates.isEnabled) {
      return; // no service worker, e.g. during development
    }

    this.updates.versionUpdates.subscribe((event) => {
      if (event.type === 'VERSION_READY') {
        this.isNewVersionReady = true;
      }
    });
    // The cached app can't be repaired (e.g. files were deleted); a reload fetches a fresh copy.
    this.updates.unrecoverable.subscribe(() => this.reload());

    this.document.addEventListener('visibilitychange', () => this.onVisibilityChange());
    setInterval(() => {
      if (this.isVisible()) {
        this.checkForUpdate();
      }
    }, UPDATE_CHECK_INTERVAL_MS);
  }

  private onVisibilityChange(): void {
    if (this.isVisible()) {
      this.checkForUpdate();
    } else if (this.isNewVersionReady) {
      this.reload();
    }
  }

  private checkForUpdate(): void {
    // Fails while offline; the next check will try again.
    this.updates.checkForUpdate().catch(() => undefined);
  }

  private isVisible(): boolean {
    return this.document.visibilityState === 'visible';
  }

  private reload(): void {
    this.document.location.reload();
  }
}
