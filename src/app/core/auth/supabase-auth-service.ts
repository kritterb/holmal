import { DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { AuthError, User } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../supabase/supabase-client';
import { AuthService, AuthUser, SendCodeResult } from './auth-service';

@Injectable()
export class SupabaseAuthService extends AuthService {
  private readonly supabase = inject(SUPABASE_CLIENT);
  private readonly document = inject(DOCUMENT);
  private readonly currentUser = signal<AuthUser | null>(null);
  private readonly sessionRestored: Promise<void>;

  readonly user = this.currentUser.asReadonly();

  constructor() {
    super();
    this.sessionRestored = this.supabase.auth.getSession().then(({ data }) => {
      this.currentUser.set(toAuthUser(data.session?.user));
    });
    this.supabase.auth.onAuthStateChange((_event, session) => {
      this.currentUser.set(toAuthUser(session?.user));
    });
  }

  whenReady(): Promise<void> {
    return this.sessionRestored;
  }

  async sendLoginCode(email: string): Promise<SendCodeResult> {
    const { error } = await this.supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        // Only people added to the project may log in; nobody can sign up on their own.
        shouldCreateUser: false,
        // A login link (used until the email contains a code) leads back to where it was requested:
        // production, a preview deployment or localhost.
        emailRedirectTo: this.document.location.origin,
      },
    });
    return error ? toSendCodeResult(error) : 'sent';
  }

  async verifyLoginCode(email: string, code: string): Promise<boolean> {
    const { error } = await this.supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    });
    return !error;
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
  }
}

function toAuthUser(user: User | undefined): AuthUser | null {
  return user ? { id: user.id, email: user.email ?? '' } : null;
}

function toSendCodeResult(error: AuthError): SendCodeResult {
  if (error.status === 429) {
    return 'rate-limited';
  }
  // Supabase answers this way when the email is not registered and sign-ups are disabled.
  if (error.code === 'otp_disabled' || error.code === 'signup_disabled') {
    return 'unknown-email';
  }
  return 'failed';
}
