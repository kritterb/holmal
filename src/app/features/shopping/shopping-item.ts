export interface ShoppingItem {
  id: string;
  /** What the user typed, e.g. "Milch" or "2 l Hafermilch". */
  name: string;
  isDone: boolean;
  /** Timestamp of the last change, used to sort "Zuletzt gekauft". */
  updatedAt: number;
  /** When the item was first created (used to highlight new items). */
  createdAt: number;
  /** When the item went on the list, or back on it from "Erledigt". Newest are shown first. */
  listedAt: number;
  /** Who put it on the list (user id); null if unknown. */
  createdBy: string | null;
  /** The meal plan put it on the list (and may take it off again). */
  addedByPlan: boolean;
  /** Planned meals this item is needed for, e.g. "Linsencurry" on Monday. */
  neededFor: PlannedMealRef[];
  /** The dish it was put on the list for ("Mach mal Lasagne"), shown as "Für Lasagne". */
  dish: string | null;
}

export interface PlannedMealRef {
  title: string;
  /** ISO date of the meal. */
  date: string;
}

/** Trims, collapses whitespace and capitalizes the first letter: "  milch " → "Milch". */
export function normalizeItemName(rawName: string): string {
  const name = rawName.trim().replace(/\s+/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** A fresh, open item; `details` overrides any of the defaults. */
export function newShoppingItem(name: string, details: Partial<ShoppingItem> = {}): ShoppingItem {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name,
    isDone: false,
    updatedAt: now,
    createdAt: now,
    listedAt: now,
    createdBy: null,
    addedByPlan: false,
    neededFor: [],
    dish: null,
    ...details,
  };
}

/**
 * An item that goes back from "Erledigt" onto the list counts as freshly listed,
 * so it shows up at the top. The database does the same (trigger on listed_at).
 */
export function withListingTime(
  before: ShoppingItem | null,
  after: ShoppingItem,
  now = Date.now(),
): ShoppingItem {
  const isBackOnList = before !== null && before.isDone && !after.isDone;
  return isBackOnList ? { ...after, listedAt: now } : after;
}

/** Newest on the list first. */
export function byListingTime(items: ShoppingItem[]): ShoppingItem[] {
  // The items array is in arrival order; reversing first keeps newer items in
  // front when two were listed in the same millisecond.
  return [...items].reverse().sort((a, b) => b.listedAt - a.listedAt);
}
