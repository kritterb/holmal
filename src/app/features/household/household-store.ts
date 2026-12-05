import { computed, inject, Service, signal } from '@angular/core';
import { HouseholdRepository } from './data/household-repository';
import { Household } from './household';

/** The current user's household and which of its lists is shown. */
@Service()
export class HouseholdStore {
  private readonly repository = inject(HouseholdRepository);

  private readonly currentHousehold = signal<Household | null>(null);
  private loading?: Promise<Household | null>;

  readonly household = this.currentHousehold.asReadonly();

  /** For now always the first list; switching lists comes later. */
  readonly activeList = computed(() => this.currentHousehold()?.lists[0] ?? null);

  /** Loads the household once; later calls reuse the result. A failed load is retried next time. */
  load(): Promise<Household | null> {
    this.loading ??= this.repository.loadMyHousehold().then(
      (household) => {
        this.currentHousehold.set(household);
        return household;
      },
      (error: unknown) => {
        this.loading = undefined;
        throw error;
      },
    );
    return this.loading;
  }

  async create(householdName: string, firstListName: string): Promise<void> {
    await this.repository.createHousehold(householdName, firstListName);
    await this.reload();
  }

  /** Returns false if the invite code is unknown. */
  async join(inviteCode: string): Promise<boolean> {
    const joined = await this.repository.joinHousehold(inviteCode);
    if (joined) {
      await this.reload();
    }
    return joined;
  }

  /** Forget everything, e.g. after logging out. */
  clear(): void {
    this.loading = undefined;
    this.currentHousehold.set(null);
  }

  private reload(): Promise<Household | null> {
    this.loading = undefined;
    return this.load();
  }
}
