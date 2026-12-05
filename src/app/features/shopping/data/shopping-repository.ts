import { ShoppingItem } from '../shopping-item';

/** A change made somewhere else (another device or family member). */
export type RemoteItemChange =
  { kind: 'saved'; item: ShoppingItem } | { kind: 'deleted'; itemId: string };

/** Call to stop listening for remote changes. */
export type StopWatching = () => void;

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

  /** Reports changes to this list made by others, live. */
  abstract watchChanges(listId: string, onChange: (change: RemoteItemChange) => void): StopWatching;
}
