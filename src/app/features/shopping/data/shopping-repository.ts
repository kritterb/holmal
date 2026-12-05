import { ShoppingItem } from '../shopping-item';

/**
 * Where shopping items are stored.
 * The UI only talks to this contract, so the mock (localStorage)
 * and the real backend (Supabase) are interchangeable.
 */
export abstract class ShoppingRepository {
  abstract loadItems(): Promise<ShoppingItem[]>;

  /** Creates the item or replaces the stored version with the same id. */
  abstract saveItem(item: ShoppingItem): Promise<void>;

  abstract deleteItem(itemId: string): Promise<void>;
}
