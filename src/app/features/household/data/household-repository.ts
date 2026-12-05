import { Household } from '../household';

export abstract class HouseholdRepository {
  /** The household the current user belongs to, or null if they have none yet. */
  abstract loadMyHousehold(): Promise<Household | null>;

  /** Creates a household with the current user as owner and a first shopping list. */
  abstract createHousehold(householdName: string, firstListName: string): Promise<void>;

  /** Returns false if no household has this invite code. */
  abstract joinHousehold(inviteCode: string): Promise<boolean>;
}
