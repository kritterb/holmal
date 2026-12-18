/** What the AI made of a spoken or typed text. */
export interface UnderstoodItems {
  items: string[];
  /** Staples a dish needs that are usually at home; shown as a hint, not added. */
  pantryItems: string[];
  /** "Lasagne" for "mach mal Lasagne"; null for a plain list. */
  dish: string | null;
}

export interface UnderstandRequest {
  householdId: string;
  text: string;
  language: string;
}

/** Turns free speech or "mach mal Lasagne" into list entries. Throws if that fails. */
export abstract class ItemUnderstandingRepository {
  abstract understand(request: UnderstandRequest): Promise<UnderstoodItems>;
}
