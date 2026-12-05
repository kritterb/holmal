import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService, SendCodeResult } from '../../core/auth/auth-service';
import { AppLogo } from '../../shared/app-logo';

type Step = 'enter-email' | 'enter-code';

const CODE_LENGTH = 6;

const SEND_ERROR_KEYS: Record<Exclude<SendCodeResult, 'sent'>, string> = {
  'unknown-email': 'auth.errors.unknownEmail',
  'rate-limited': 'auth.errors.rateLimited',
  failed: 'auth.errors.failed',
};

/**
 * Two steps: enter your email, then the 6-digit code from the email.
 * A code (instead of a magic link) also works in the installed iPhone app,
 * where links from the mail app would open in Safari instead.
 */
@Component({
  selector: 'app-login-page',
  imports: [AppLogo, TranslocoPipe],
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly codeLength = CODE_LENGTH;
  protected readonly step = signal<Step>('enter-email');
  protected readonly email = signal('');
  protected readonly code = signal('');
  protected readonly isBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);

  protected async sendCode(event?: Event): Promise<void> {
    event?.preventDefault();
    if (!this.email().trim() || this.isBusy()) {
      return;
    }

    this.startRequest();
    const result = await this.auth.sendLoginCode(this.email());
    this.isBusy.set(false);

    if (result === 'sent') {
      this.step.set('enter-code');
    } else {
      this.errorKey.set(SEND_ERROR_KEYS[result]);
    }
  }

  protected updateCode(input: string): void {
    const digits = input.replace(/\D/g, '').slice(0, CODE_LENGTH);
    this.code.set(digits);
    if (digits.length === CODE_LENGTH) {
      void this.verifyCode();
    }
  }

  protected async verifyCode(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.code().length !== CODE_LENGTH || this.isBusy()) {
      return;
    }

    this.startRequest();
    const isValid = await this.auth.verifyLoginCode(this.email(), this.code());
    this.isBusy.set(false);

    if (isValid) {
      await this.router.navigateByUrl('/');
    } else {
      this.code.set('');
      this.errorKey.set('auth.errors.wrongCode');
    }
  }

  protected useOtherEmail(): void {
    this.step.set('enter-email');
    this.code.set('');
    this.errorKey.set(null);
  }

  private startRequest(): void {
    this.isBusy.set(true);
    this.errorKey.set(null);
  }
}
