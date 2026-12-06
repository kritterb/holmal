export interface ShoppingItem {
  id: string;
  /** What the user typed, e.g. "Milch" or "2 l Hafermilch". */
  name: string;
  isDone: boolean;
  /** Timestamp of the last change, used to sort "Zuletzt gekauft". */
  updatedAt: number;
  /** When the item was put on the list. */
  createdAt: number;
  /** Who put it on the list (user id); null if unknown. */
  createdBy: string | null;
  /** The meal plan put it on the list (and may take it off again). */
  addedByPlan: boolean;
  /** Planned meals this item is needed for, e.g. "Linsencurry" on Monday. */
  neededFor: PlannedMealRef[];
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
    createdBy: null,
    addedByPlan: false,
    neededFor: [],
    ...details,
  };
}
