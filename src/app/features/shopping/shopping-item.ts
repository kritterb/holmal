export interface ShoppingItem {
  id: string;
  /** What the user typed, e.g. "Milch" or "2 l Hafermilch". */
  name: string;
  isDone: boolean;
  /** Timestamp of the last change, used to sort "Zuletzt gekauft". */
  updatedAt: number;
}

/** Trims, collapses whitespace and capitalizes the first letter: "  milch " → "Milch". */
export function normalizeItemName(rawName: string): string {
  const name = rawName.trim().replace(/\s+/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}
