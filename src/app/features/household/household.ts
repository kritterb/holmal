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
