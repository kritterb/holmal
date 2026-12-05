import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { HouseholdStore } from './household-store';

// Note: inject() only works before the first `await`, so dependencies are collected up front.

/** Users without a household are sent to set one up first. */
export const requireHousehold: CanActivateFn = async () => {
  const householdStore = inject(HouseholdStore);
  const router = inject(Router);
  const household = await householdStore.load();
  return household ? true : router.createUrlTree(['/setup']);
};

/** The setup page is only for users who don't have a household yet. */
export const requireNoHousehold: CanActivateFn = async () => {
  const householdStore = inject(HouseholdStore);
  const router = inject(Router);
  const household = await householdStore.load();
  return household ? router.createUrlTree(['/']) : true;
};
