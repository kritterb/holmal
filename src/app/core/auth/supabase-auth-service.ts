import { inject, Injectable, signal } from '@angular/core';
import { AuthError, User } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../supabase/supabase-client';
import { AuthService, AuthUser, ChangePasswordResult, SignInResult } from './auth-service';

@Injectable()
export class SupabaseAuthService extends AuthService {
  private readonly supabase = inject(SUPABASE_CLIENT);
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

  async signIn(email: string, password: string): Promise<SignInResult> {
    const { error } = await this.supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (!error) {
      return 'signed-in';
    }
    if (error.status === 429) {
      return 'rate-limited';
    }
    return error.code === 'invalid_credentials' ? 'wrong-credentials' : 'failed';
  }

  async changePassword(newPassword: string): Promise<ChangePasswordResult> {
    const { error } = await this.supabase.auth.updateUser({ password: newPassword });
    return error ? toChangePasswordResult(error) : 'changed';
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
  }
}

function toAuthUser(user: User | undefined): AuthUser | null {
  return user ? { id: user.id, email: user.email ?? '' } : null;
}

function toChangePasswordResult(error: AuthError): ChangePasswordResult {
  switch (error.code) {
    case 'weak_password':
      return 'too-weak';
    case 'same_password':
      return 'same-as-before';
    default:
      return 'failed';
  }
}
