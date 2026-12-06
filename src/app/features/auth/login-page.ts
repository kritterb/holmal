import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthService, SignInResult } from '../../core/auth/auth-service';
import { AppLogo } from '../../shared/app-logo';

const ERROR_KEYS: Record<Exclude<SignInResult, 'signed-in'>, string> = {
  'wrong-credentials': 'auth.errors.wrongCredentials',
  'rate-limited': 'auth.errors.rateLimited',
  failed: 'auth.errors.failed',
};

/**
 * Email and password. The fields use the autocomplete hints that let
 * the iPhone keychain save and fill in the password (Face ID).
 */
@Component({
  selector: 'app-login-page',
  imports: [AppLogo, TranslocoPipe],
  templateUrl: './login-page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly isBusy = signal(false);
  protected readonly errorKey = signal<string | null>(null);

  protected async signIn(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.email().trim() || !this.password() || this.isBusy()) {
      return;
    }

    this.isBusy.set(true);
    this.errorKey.set(null);
    const result = await this.auth.signIn(this.email(), this.password());
    this.isBusy.set(false);

    if (result === 'signed-in') {
      await this.router.navigateByUrl('/');
    } else {
      this.errorKey.set(ERROR_KEYS[result]);
    }
  }
}
