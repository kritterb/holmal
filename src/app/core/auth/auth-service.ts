import { Signal } from '@angular/core';

export interface AuthUser {
  id: string;
  email: string;
}

export type SendCodeResult = 'sent' | 'unknown-email' | 'rate-limited' | 'failed';

/**
 * Login with a one-time code sent by email (no passwords).
 * Implemented by Supabase in production and by a fake in mock mode.
 */
export abstract class AuthService {
  /** The logged-in user, or null. Only meaningful after `whenReady()` resolved. */
  abstract readonly user: Signal<AuthUser | null>;

  /** Resolves once a stored session (if any) has been restored. */
  abstract whenReady(): Promise<void>;

  abstract sendLoginCode(email: string): Promise<SendCodeResult>;

  /** Returns false if the code is wrong or expired. */
  abstract verifyLoginCode(email: string, code: string): Promise<boolean>;

  abstract signOut(): Promise<void>;
}
