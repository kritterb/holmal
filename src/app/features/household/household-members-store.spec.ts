import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth-service';
import { HouseholdRepository } from './data/household-repository';
import { HouseholdMember } from './household';
import { HouseholdMembersStore } from './household-members-store';

const ME: HouseholdMember = { userId: 'me', displayName: 'Kai', role: 'owner', isMe: true };
const ANNA: HouseholdMember = { userId: 'anna', displayName: 'Anna', role: 'member', isMe: false };

function setUp(initialMembers: HouseholdMember[]) {
  let members = initialMembers;
  let reportOnline: (ids: ReadonlySet<string>) => void = () => undefined;
  const repository = {
    loadMembers: vi.fn(async () => members),
    watchOnlineMembers: vi.fn(
      (_householdId: string, _me: string, onChange: typeof reportOnline) => {
        reportOnline = onChange;
        return () => undefined;
      },
    ),
  };

  TestBed.configureTestingModule({
    providers: [
      { provide: HouseholdRepository, useValue: repository },
      { provide: AuthService, useValue: { user: signal({ id: 'me', email: 'kai@example.com' }) } },
    ],
  });

  return {
    store: TestBed.inject(HouseholdMembersStore),
    repository,
    setMembers: (next: HouseholdMember[]) => (members = next),
    reportOnline: (ids: string[]) => reportOnline(new Set(ids)),
  };
}

describe('HouseholdMembersStore', () => {
  it('marks members who have the app open', async () => {
    const { store, reportOnline } = setUp([ME, ANNA]);
    await store.connect('household-1');

    reportOnline(['me', 'anna']);

    expect(store.membersWithStatus().map((member) => member.isOnline)).toEqual([true, true]);
    expect(store.othersOnline().map((member) => member.displayName)).toEqual(['Anna']);
  });

  it('does not count the current user as "someone else online"', async () => {
    const { store, reportOnline } = setUp([ME, ANNA]);
    await store.connect('household-1');

    reportOnline(['me']);

    expect(store.othersOnline()).toEqual([]);
  });

  it('reloads the members when someone new shows up online', async () => {
    const { store, repository, setMembers, reportOnline } = setUp([ME]);
    await store.connect('household-1');

    setMembers([ME, ANNA]);
    reportOnline(['me', 'anna']);
    await vi.waitFor(() => expect(store.othersOnline().length).toBe(1));

    expect(repository.loadMembers).toHaveBeenCalledTimes(2);
  });
});
