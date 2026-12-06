import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AuthService } from '../../../core/auth/auth-service';
import { ChangePasswordForm } from '../../auth/components/change-password-form';
import { ShoppingListStore } from '../../shopping/shopping-list-store';
import { HouseholdStore } from '../household-store';

const COPIED_HINT_DURATION_MS = 2000;

/** Button in the header that opens household info: invite code and logout. */
@Component({
  selector: 'app-household-menu',
  imports: [ChangePasswordForm, TranslocoPipe],
  template: `
    <button
      type="button"
      class="grid size-11 place-items-center rounded-full text-ink-muted active:bg-surface"
      aria-controls="household-menu"
      [attr.aria-label]="'household.menuLabel' | transloco"
      [attr.aria-expanded]="isOpen()"
      (click)="isOpen.set(!isOpen())"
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
          d="M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8"
        />
      </svg>
    </button>

    @if (isOpen() && householdStore.household(); as household) {
      <div
        id="household-menu"
        class="absolute top-full right-3 left-3 z-20 mt-1 space-y-4 rounded-2xl bg-surface-raised p-4 shadow-xl shadow-black/50"
        animate.enter="toast-enter"
      >
        <p class="font-semibold">{{ household.name }}</p>

        <div>
          <p class="text-sm font-medium">{{ 'household.inviteHeading' | transloco }}</p>
          <p class="text-sm text-ink-muted">{{ 'household.inviteHint' | transloco }}</p>
          <div class="mt-2 flex items-center gap-2">
            <code
              class="flex-1 rounded-xl bg-canvas px-3 py-2.5 text-center font-mono text-lg tracking-widest"
            >
              {{ household.inviteCode }}
            </code>
            <button
              type="button"
              class="text-button shrink-0"
              (click)="shareInviteCode(household.inviteCode)"
            >
              {{ (wasCopied() ? 'household.copied' : 'household.shareCode') | transloco }}
            </button>
          </div>
        </div>

        <div class="space-y-1 border-t border-line pt-3 text-sm">
          <p class="truncate text-ink-muted">
            {{ 'household.signedInAs' | transloco: { email: auth.user()?.email } }}
          </p>
          @if (isChangingPassword()) {
            <app-change-password-form
              (changed)="passwordChanged.set(true)"
              (closed)="isChangingPassword.set(false)"
            />
          } @else {
            <div class="-mx-2 flex items-center justify-between">
              <button type="button" class="text-button" (click)="startChangingPassword()">
                {{ (passwordChanged() ? 'password.changed' : 'password.changeAction') | transloco }}
              </button>
              <button type="button" class="text-button text-danger" (click)="signOut()">
                {{ 'household.signOut' | transloco }}
              </button>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class HouseholdMenu {
  protected readonly auth = inject(AuthService);
  protected readonly householdStore = inject(HouseholdStore);
  private readonly shoppingListStore = inject(ShoppingListStore);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  protected readonly isOpen = signal(false);
  protected readonly wasCopied = signal(false);
  protected readonly isChangingPassword = signal(false);
  protected readonly passwordChanged = signal(false);

  /** Opens the phone's share sheet (e.g. WhatsApp); falls back to copying the code. */
  protected async shareInviteCode(code: string): Promise<void> {
    const message = this.transloco.translate('household.shareMessage', { code });
    if (navigator.share) {
      await navigator.share({ text: message }).catch(() => undefined); // closing the sheet is fine
      return;
    }
    await navigator.clipboard.writeText(code);
    this.wasCopied.set(true);
    setTimeout(() => this.wasCopied.set(false), COPIED_HINT_DURATION_MS);
  }

  protected startChangingPassword(): void {
    this.passwordChanged.set(false);
    this.isChangingPassword.set(true);
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.shoppingListStore.closeList();
    this.householdStore.clear();
    await this.router.navigateByUrl('/login');
  }
}
