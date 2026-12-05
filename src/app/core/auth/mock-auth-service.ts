import { Injectable, signal } from '@angular/core';
import { AuthService, AuthUser, SendCodeResult } from './auth-service';

const DEMO_USER: AuthUser = { id: 'demo-user', email: 'demo@holmal.local' };

/** Mock mode: always logged in as a demo user. */
@Injectable()
export class MockAuthService extends AuthService {
  readonly user = signal<AuthUser | null>(DEMO_USER).asReadonly();

  async whenReady(): Promise<void> {}

  async sendLoginCode(): Promise<SendCodeResult> {
    return 'sent';
  }

  async verifyLoginCode(): Promise<boolean> {
    return true;
  }

  async signOut(): Promise<void> {}
}
