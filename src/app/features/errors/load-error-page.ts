import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService } from '../../core/auth/auth-service';
import { AppLogo } from '../../shared/app-logo';
import { HouseholdMembersStore } from '../household/household-members-store';
import { HouseholdStore } from '../household/household-store';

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
  private readonly auth = inject(AuthService);
  private readonly householdStore = inject(HouseholdStore);
  private readonly membersStore = inject(HouseholdMembersStore);
  private readonly router = inject(Router);

  protected retry(): void {
    void this.router.navigateByUrl('/');
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.membersStore.disconnect();
    this.householdStore.clear();
    await this.router.navigateByUrl('/login');
  }
}
