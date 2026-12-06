import { StopWatching } from '../../../core/data/stop-watching';
import { ShoppingItem } from '../shopping-item';

/** A change made somewhere else (another device or family member). */
export type RemoteItemChange =
  { kind: 'saved'; item: ShoppingItem } | { kind: 'deleted'; itemId: string };

/**
 * Where shopping items are stored.
 * The UI only talks to this contract, so the mock (localStorage)
 * and the real backend (Supabase) are interchangeable.
 */
export abstract class ShoppingRepository {
  abstract loadItems(listId: string): Promise<ShoppingItem[]>;

  /** Creates the item or replaces the stored version with the same id. */
  abstract saveItem(listId: string, item: ShoppingItem): Promise<void>;

  abstract deleteItem(itemId: string): Promise<void>;

  /**
   * Records that the current user is looking at the list now. Returns when they
   * saw it the time before (ms), or null on their very first visit.
   */
  abstract markListSeen(listId: string): Promise<number | null>;

  /** Reports changes to this list made by others, live. */
  abstract watchChanges(listId: string, onChange: (change: RemoteItemChange) => void): StopWatching;
}
