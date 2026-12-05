import { Injectable } from '@angular/core';
import { Household } from '../household';
import { HouseholdRepository } from './household-repository';

const DEMO_HOUSEHOLD: Household = {
  id: 'demo-household',
  name: 'Demo-Haushalt',
  inviteCode: 'DEMO2345AB',
  lists: [{ id: 'demo-list', name: 'Einkaufsliste' }],
};

/** Mock mode: there is always exactly one demo household with one list. */
@Injectable()
export class MockHouseholdRepository extends HouseholdRepository {
  async loadMyHousehold(): Promise<Household> {
    return DEMO_HOUSEHOLD;
  }

  async createHousehold(): Promise<void> {}

  async joinHousehold(): Promise<boolean> {
    return true;
  }
}
