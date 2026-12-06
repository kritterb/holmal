import { Injectable } from '@angular/core';
import { StopWatching } from '../../../core/data/stop-watching';
import { Household, HouseholdMember } from '../household';
import { HouseholdRepository } from './household-repository';

const DEMO_HOUSEHOLD: Household = {
  id: 'demo-household',
  name: 'Demo-Haushalt',
  inviteCode: 'DEMO2345AB',
  lists: [{ id: 'demo-list', name: 'Einkaufsliste' }],
};

const DEMO_MEMBERS: HouseholdMember[] = [
  { userId: 'demo-user', displayName: 'Demo', role: 'owner', isMe: true },
  { userId: 'demo-partner', displayName: 'Anna', role: 'member', isMe: false },
];

/** Mock mode: one demo household with one list, two members who are both "online". */
@Injectable()
export class MockHouseholdRepository extends HouseholdRepository {
  async loadMyHousehold(): Promise<Household> {
    return DEMO_HOUSEHOLD;
  }

  async createHousehold(): Promise<void> {}

  async joinHousehold(): Promise<boolean> {
    return true;
  }

  async loadMembers(): Promise<HouseholdMember[]> {
    return [...DEMO_MEMBERS]; // a new array each time, like a real backend response
  }

  async changeMyDisplayName(
    _householdId: string,
    _myUserId: string,
    displayName: string,
  ): Promise<void> {
    DEMO_MEMBERS[0] = { ...DEMO_MEMBERS[0], displayName };
  }

  watchOnlineMembers(
    _householdId: string,
    _myUserId: string,
    onChange: (onlineUserIds: ReadonlySet<string>) => void,
  ): StopWatching {
    onChange(new Set(DEMO_MEMBERS.map((member) => member.userId)));
    return () => undefined;
  }
}
