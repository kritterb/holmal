import { Component, inject, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import {
  AuthService,
  ChangePasswordResult,
  MIN_PASSWORD_LENGTH,
} from '../../../core/auth/auth-service';

const ERROR_KEYS: Record<Exclude<ChangePasswordResult, 'changed'>, string> = {
  'too-weak': 'password.errors.tooWeak',
  'same-as-before': 'password.errors.sameAsBefore',
  failed: 'password.errors.failed',
};

/** Lets the logged-in user set a new password. */
@Component({
  selector: 'app-change-password-form',
  imports: [TranslocoPipe],
  template: `
    <form class="space-y-2" (submit)="save($event)">
      <!-- Tells the iPhone keychain which account the new password belongs to. -->
      <input type="email" autocomplete="username" [value]="email()" hidden readonly />
      <label class="block">
        <span class="mb-1 block text-sm text-ink-muted">
          {{ 'password.newPasswordLabel' | transloco: { minLength: minLength } }}
        </span>
        <input
          #passwordInput
          class="text-field bg-canvas"
          type="password"
          autocomplete="new-password"
          [attr.minlength]="minLength"
          [value]="newPassword()"
          (input)="newPassword.set(passwordInput.value)"
        />
      </label>
      @if (errorKey(); as key) {
        <p class="text-sm text-danger" role="alert">{{ key | transloco }}</p>
      }
      <div class="flex justify-end gap-2">
        <button type="button" class="text-button text-ink-muted" (click)="closed.emit()">
          {{ 'password.cancel' | transloco }}
        </button>
        <button
          type="submit"
          class="text-button"
          [disabled]="isBusy() || newPassword().length < minLength"
        >
          {{ 'password.save' | transloco }}
        </button>
      </div>
    </form>
  `,
})
export class ChangePasswordForm {
  private readonly auth = inject(AuthService);

  /** Emitted after a successful change and when cancelled. */
  readonly closed = output();
  readonly changed = output();

  protected readonly minLength = MIN_PASSWORD_LENGTH;
  protected readonly email = signal(this.auth.user()?.email ?? '');
  protected readonly newPassword = signal('');
  protected readonly isBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.newPassword().length < this.minLength || this.isBusy()) {
      return;
    }

    this.isBusy.set(true);
    this.errorKey.set(null);
    const result = await this.auth.changePassword(this.newPassword());
    this.isBusy.set(false);

    if (result === 'changed') {
      this.changed.emit();
      this.closed.emit();
    } else {
      this.errorKey.set(ERROR_KEYS[result]);
    }
  }
}
