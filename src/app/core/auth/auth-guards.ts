import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth-service';

// Note: inject() only works before the first `await`, so dependencies are collected up front.

/** Lets only logged-in users through; everybody else goes to the login page. */
export const requireLogin: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.user() ? true : router.createUrlTree(['/login']);
};

/** The login page makes no sense when already logged in. */
export const requireLoggedOut: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  return auth.user() ? router.createUrlTree(['/']) : true;
};
