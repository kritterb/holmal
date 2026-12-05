import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AppLogo } from '../../shared/app-logo';
import { HouseholdStore } from './household-store';

/** First step after the very first login: create a household or join one by invite code. */
@Component({
  selector: 'app-setup-page',
  imports: [AppLogo, TranslocoPipe],
  templateUrl: './setup-page.html',
})
export class SetupPage {
  private readonly householdStore = inject(HouseholdStore);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  protected readonly householdName = signal('');
  protected readonly inviteCode = signal('');
  protected readonly isBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);

  protected async createHousehold(event: Event): Promise<void> {
    event.preventDefault();
    const firstListName = this.transloco.translate('setup.firstListName');
    await this.runAndOpenList(() =>
      this.householdStore.create(this.householdName().trim(), firstListName),
    );
  }

  protected async joinHousehold(event: Event): Promise<void> {
    event.preventDefault();
    await this.runAndOpenList(async () => {
      const joined = await this.householdStore.join(this.inviteCode());
      if (!joined) {
        this.errorKey.set('setup.unknownCode');
      }
      return joined;
    });
  }

  /** Runs the action; on success the user lands on their shopping list. */
  private async runAndOpenList(action: () => Promise<boolean | void>): Promise<void> {
    if (this.isBusy()) {
      return;
    }
    this.isBusy.set(true);
    this.errorKey.set(null);
    try {
      const succeeded = (await action()) !== false;
      if (succeeded) {
        await this.router.navigateByUrl('/');
      }
    } catch {
      this.errorKey.set('setup.failed');
    } finally {
      this.isBusy.set(false);
    }
  }
}
