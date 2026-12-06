import { computed, inject, Service, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth-service';
import { StopWatching } from '../../core/data/stop-watching';
import { HouseholdRepository } from './data/household-repository';
import { HouseholdMember } from './household';

export interface MemberWithStatus extends HouseholdMember {
  /** Has the app open right now. */
  isOnline: boolean;
}

/** Who belongs to the household and who has the app open right now. */
@Service()
export class HouseholdMembersStore {
  private readonly repository = inject(HouseholdRepository);
  private readonly auth = inject(AuthService);

  private readonly members = signal<HouseholdMember[]>([]);
  private readonly onlineUserIds = signal<ReadonlySet<string>>(new Set());
  private connectedHouseholdId: string | null = null;
  private stopWatchingPresence?: StopWatching;

  readonly membersWithStatus = computed<MemberWithStatus[]>(() =>
    this.members().map((member) => ({
      ...member,
      isOnline: this.onlineUserIds().has(member.userId),
    })),
  );

  /** Other people using the app at the same time, e.g. for "Anna is here too". */
  readonly othersOnline = computed(() =>
    this.membersWithStatus().filter((member) => member.isOnline && !member.isMe),
  );

  /** Loads the members and announces that this user is online. */
  async connect(householdId: string): Promise<void> {
    const myUserId = this.auth.user()?.id;
    if (!myUserId || householdId === this.connectedHouseholdId) {
      return;
    }
    this.disconnect();
    this.connectedHouseholdId = householdId;

    await this.refreshMembers();
    this.stopWatchingPresence = this.repository.watchOnlineMembers(
      householdId,
      myUserId,
      (onlineUserIds) => {
        this.onlineUserIds.set(onlineUserIds);
        // Someone online we don't know yet has probably just joined the household.
        if ([...onlineUserIds].some((userId) => !this.isKnownMember(userId))) {
          void this.refreshMembers();
        }
      },
    );
  }

  disconnect(): void {
    this.stopWatchingPresence?.();
    this.stopWatchingPresence = undefined;
    this.connectedHouseholdId = null;
    this.members.set([]);
    this.onlineUserIds.set(new Set());
  }

  /** Returns false if saving failed. */
  async changeMyDisplayName(displayName: string): Promise<boolean> {
    const householdId = this.connectedHouseholdId;
    const myUserId = this.auth.user()?.id;
    if (!householdId || !myUserId || !displayName.trim()) {
      return false;
    }
    try {
      await this.repository.changeMyDisplayName(householdId, myUserId, displayName);
      await this.refreshMembers();
      return true;
    } catch {
      return false;
    }
  }

  private async refreshMembers(): Promise<void> {
    const householdId = this.connectedHouseholdId;
    if (!householdId) {
      return;
    }
    try {
      const members = await this.repository.loadMembers(householdId);
      if (householdId === this.connectedHouseholdId) {
        this.members.set(members);
      }
    } catch (error) {
      // Not critical: the list still works without the member overview.
      console.warn('Could not load household members', error);
    }
  }

  private isKnownMember(userId: string): boolean {
    return this.members().some((member) => member.userId === userId);
  }
}
