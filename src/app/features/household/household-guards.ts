import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';
import { Household } from './household';
import { HouseholdStore } from './household-store';

// Note: inject() only works before the first `await`, so dependencies are collected up front.

/** Users without a household are sent to set one up first. */
export const requireHousehold: CanActivateFn = async () => {
  const householdStore = inject(HouseholdStore);
  const router = inject(Router);
  return decideByHousehold(householdStore, router, (household) =>
    household ? true : router.createUrlTree(['/setup']),
  );
};

/** The setup page is only for users who don't have a household yet. */
export const requireNoHousehold: CanActivateFn = async () => {
  const householdStore = inject(HouseholdStore);
  const router = inject(Router);
  return decideByHousehold(householdStore, router, (household) =>
    household ? router.createUrlTree(['/']) : true,
  );
};

/** Loads the household; if that fails (offline, server error) the error page is shown. */
async function decideByHousehold(
  householdStore: HouseholdStore,
  router: Router,
  decide: (household: Household | null) => true | UrlTree,
): Promise<true | UrlTree> {
  try {
    return decide(await householdStore.load());
  } catch (error) {
    console.error('Could not load household', error);
    return router.createUrlTree(['/error']);
  }
}
