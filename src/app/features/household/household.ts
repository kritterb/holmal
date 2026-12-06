export interface ShoppingList {
  id: string;
  name: string;
}

/** A group of people (e.g. a family) sharing shopping lists. */
export interface Household {
  id: string;
  name: string;
  /** Others join the household by entering this code. */
  inviteCode: string;
  /** Oldest list first. */
  lists: ShoppingList[];
}

export interface HouseholdMember {
  userId: string;
  /** Chosen by the member; falls back to the part of their email before the @. */
  displayName: string;
  role: 'owner' | 'member';
  isMe: boolean;
}
