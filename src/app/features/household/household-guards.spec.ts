import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { HouseholdRepository } from './data/household-repository';
import { Household } from './household';
import { requireHousehold } from './household-guards';

function setUpRepository(loadMyHousehold: () => Promise<Household | null>): void {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: HouseholdRepository, useValue: { loadMyHousehold } }],
  });
}

async function runRequireHousehold(): Promise<unknown> {
  return TestBed.runInInjectionContext(() =>
    requireHousehold({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
}

function urlOf(result: unknown): string {
  return TestBed.inject(Router).serializeUrl(result as UrlTree);
}

describe('requireHousehold', () => {
  it('lets users with a household through', async () => {
    setUpRepository(async () => ({ id: 'h1', name: 'Familie', inviteCode: 'ABC', lists: [] }));

    expect(await runRequireHousehold()).toBe(true);
  });

  it('sends users without a household to the setup page', async () => {
    setUpRepository(async () => null);

    expect(urlOf(await runRequireHousehold())).toBe('/setup');
  });

  it('shows the error page instead of a blank screen when loading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setUpRepository(() => Promise.reject(new Error('permission denied')));

    expect(urlOf(await runRequireHousehold())).toBe('/error');
  });
});
