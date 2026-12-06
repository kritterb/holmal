import { Signal } from '@angular/core';

export interface AuthUser {
  id: string;
  email: string;
}

export type SignInResult = 'signed-in' | 'wrong-credentials' | 'rate-limited' | 'failed';

export type ChangePasswordResult = 'changed' | 'too-weak' | 'same-as-before' | 'failed';

/** Minimum length, enforced by Supabase as well (`minimum_password_length` in supabase/config.jsonc). */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Login with email and password. Accounts are created by an admin in the
 * Supabase dashboard; there is no self sign-up.
 * Implemented by Supabase in production and by a fake in mock mode.
 */
export abstract class AuthService {
  /** The logged-in user, or null. Only meaningful after `whenReady()` resolved. */
  abstract readonly user: Signal<AuthUser | null>;

  /** Resolves once a stored session (if any) has been restored. */
  abstract whenReady(): Promise<void>;

  abstract signIn(email: string, password: string): Promise<SignInResult>;

  /** Sets a new password for the logged-in user. */
  abstract changePassword(newPassword: string): Promise<ChangePasswordResult>;

  abstract signOut(): Promise<void>;
}
