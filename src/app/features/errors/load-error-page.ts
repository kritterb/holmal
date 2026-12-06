import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { SignOut } from '../../core/auth/sign-out';
import { AppLogo } from '../../shared/app-logo';

/** Shown instead of a blank page when the app can't load its data (offline, server error). */
@Component({
  selector: 'app-load-error-page',
  imports: [AppLogo, TranslocoPipe],
  template: `
    <main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 text-center">
      <app-logo />
      <h1 class="mt-6 text-xl font-semibold">{{ 'loadError.title' | transloco }}</h1>
      <p class="mt-1 text-ink-muted">{{ 'loadError.hint' | transloco }}</p>
      <button type="button" class="primary-button mt-8" (click)="retry()">
        {{ 'loadError.retry' | transloco }}
      </button>
      <button type="button" class="text-button mt-3 self-center" (click)="signOut()">
        {{ 'household.signOut' | transloco }}
      </button>
    </main>
  `,
})
export class LoadErrorPage {
  private readonly signOutService = inject(SignOut);
  private readonly router = inject(Router);

  protected retry(): void {
    void this.router.navigateByUrl('/');
  }

  protected async signOut(): Promise<void> {
    await this.signOutService.run();
  }
}
