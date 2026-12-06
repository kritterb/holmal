import { StopWatching } from '../../../core/data/stop-watching';
import { Household, HouseholdMember } from '../household';

export abstract class HouseholdRepository {
  /** The household the current user belongs to, or null if they have none yet. */
  abstract loadMyHousehold(): Promise<Household | null>;

  /** Creates a household with the current user as owner and a first shopping list. */
  abstract createHousehold(householdName: string, firstListName: string): Promise<void>;

  /** Returns false if no household has this invite code. */
  abstract joinHousehold(inviteCode: string): Promise<boolean>;

  /** Everyone in the household, in the order they joined. */
  abstract loadMembers(householdId: string): Promise<HouseholdMember[]>;

  abstract changeMyDisplayName(
    householdId: string,
    myUserId: string,
    displayName: string,
  ): Promise<void>;

  /**
   * Announces that the current user has the app open, and reports
   * which members currently have it open (including the current user).
   */
  abstract watchOnlineMembers(
    householdId: string,
    myUserId: string,
    onChange: (onlineUserIds: ReadonlySet<string>) => void,
  ): StopWatching;
}
