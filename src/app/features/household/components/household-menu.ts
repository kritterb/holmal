import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { AuthService } from '../../../core/auth/auth-service';
import { ChangePasswordForm } from '../../auth/components/change-password-form';
import { HouseholdMembersStore } from '../household-members-store';
import { ShoppingListStore } from '../../shopping/shopping-list-store';
import { HouseholdStore } from '../household-store';
import { MemberList } from './member-list';

const COPIED_HINT_DURATION_MS = 2000;

/**
 * Button in the header that opens household info: invite code, password and logout.
 * The menu is a native modal <dialog>: it sits above everything, dims and blocks the
 * list behind it, and closes via the close button, a tap outside, or Escape.
 */
@Component({
  selector: 'app-household-menu',
  imports: [ChangePasswordForm, MemberList, RouterLink, TranslocoPipe],
  template: `
    <button
      type="button"
      class="grid size-11 place-items-center rounded-full text-ink-muted active:bg-surface"
      aria-haspopup="dialog"
      [attr.aria-label]="'household.menuLabel' | transloco"
      (click)="open()"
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

    <dialog
      #dialog
      class="household-dialog"
      [attr.aria-label]="'household.menuLabel' | transloco"
      (click)="closeOnBackdropTap($event)"
      (close)="onDialogClosed()"
    >
      @if (isOpen() && householdStore.household(); as household) {
        <div class="space-y-4 p-4">
          <div class="-mt-1 -mr-2 flex items-center justify-between">
            <p class="font-semibold">{{ household.name }}</p>
            <button
              type="button"
              class="grid size-10 place-items-center rounded-full text-ink-muted active:bg-surface"
              [attr.aria-label]="'household.closeMenu' | transloco"
              (click)="close()"
            >
              <svg
                class="size-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                aria-hidden="true"
              >
                <path stroke-linecap="round" d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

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

          <app-member-list class="block border-t border-line pt-3" />

          <a
            routerLink="/siri"
            class="-mx-1 flex items-center justify-between rounded-xl border-t border-line px-1 pt-3 text-[15px]"
            (click)="close()"
          >
            <span>🎙️ {{ 'voice.menuEntry' | transloco }}</span>
            <span class="text-ink-muted" aria-hidden="true">›</span>
          </a>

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
                  {{
                    (passwordChanged() ? 'password.changed' : 'password.changeAction') | transloco
                  }}
                </button>
                <button type="button" class="text-button text-danger" (click)="signOut()">
                  {{ 'household.signOut' | transloco }}
                </button>
              </div>
            }
          </div>
        </div>
      }
    </dialog>
  `,
  styles: `
    .household-dialog {
      width: calc(100% - 1.5rem);
      max-width: 34rem;
      margin: calc(env(safe-area-inset-top) + 4.5rem) auto auto;
      border-radius: 1rem;
      background: var(--color-surface-raised);
      color: var(--color-ink);
      box-shadow: 0 20px 40px rgb(0 0 0 / 0.5);
    }
    .household-dialog::backdrop {
      background: rgb(0 0 0 / 0.5);
    }
    .household-dialog[open] {
      animation: slide-in 160ms ease-out;
    }
  `,
})
export class HouseholdMenu {
  protected readonly auth = inject(AuthService);
  protected readonly householdStore = inject(HouseholdStore);
  private readonly shoppingListStore = inject(ShoppingListStore);
  private readonly membersStore = inject(HouseholdMembersStore);
  private readonly transloco = inject(TranslocoService);
  private readonly router = inject(Router);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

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

  protected open(): void {
    this.isOpen.set(true);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  /** A tap on the dimmed area hits the <dialog> itself; taps on its content hit inner elements. */
  protected closeOnBackdropTap(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.close();
    }
  }

  /** Runs for every way of closing, including Escape. */
  protected onDialogClosed(): void {
    this.isOpen.set(false);
    this.isChangingPassword.set(false);
  }

  protected startChangingPassword(): void {
    this.passwordChanged.set(false);
    this.isChangingPassword.set(true);
  }

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    this.shoppingListStore.closeList();
    this.membersStore.disconnect();
    this.householdStore.clear();
    await this.router.navigateByUrl('/login');
  }
}
