import { StopWatching } from '../../../core/data/stop-watching';
import { inject, Injectable } from '@angular/core';
import { Tables } from '../../../core/supabase/database.types';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import { ShoppingItem } from '../shopping-item';
import { RemoteItemChange, ShoppingRepository } from './shopping-repository';

type ItemRow = Tables<'shopping_items'>;

const ITEM_COLUMNS = 'id, list_id, name, is_done, updated_at';

@Injectable()
export class SupabaseShoppingRepository extends ShoppingRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  async loadItems(listId: string): Promise<ShoppingItem[]> {
    const { data, error } = await this.supabase
      .from('shopping_items')
      .select(ITEM_COLUMNS)
      .eq('list_id', listId)
      .order('created_at');

    if (error) {
      throw error;
    }
    return data.map(toShoppingItem);
  }

  async saveItem(listId: string, item: ShoppingItem): Promise<void> {
    const { error } = await this.supabase
      .from('shopping_items')
      .upsert({ id: item.id, list_id: listId, name: item.name, is_done: item.isDone });

    if (error) {
      throw error;
    }
  }

  async deleteItem(itemId: string): Promise<void> {
    const { error } = await this.supabase.from('shopping_items').delete().eq('id', itemId);
    if (error) {
      throw error;
    }
  }

  watchChanges(listId: string, onChange: (change: RemoteItemChange) => void): StopWatching {
    const itemsOfThisList = `list_id=eq.${listId}`;
    const reportSaved = (payload: { new: ItemRow }) =>
      onChange({ kind: 'saved', item: toShoppingItem(payload.new) });

    const channel = this.supabase
      .channel(`shopping-items:${listId}`)
      .on<ItemRow>(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shopping_items', filter: itemsOfThisList },
        reportSaved,
      )
      .on<ItemRow>(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'shopping_items', filter: itemsOfThisList },
        reportSaved,
      )
      // Supabase can't filter delete events. Ids of items that aren't on this list are ignored by the store.
      .on<ItemRow>(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'shopping_items' },
        (payload) => {
          if (payload.old.id) {
            onChange({ kind: 'deleted', itemId: payload.old.id });
          }
        },
      )
      .subscribe();

    return () => void this.supabase.removeChannel(channel);
  }
}

function toShoppingItem(
  row: Pick<ItemRow, 'id' | 'name' | 'is_done' | 'updated_at'>,
): ShoppingItem {
  return {
    id: row.id,
    name: row.name,
    isDone: row.is_done,
    updatedAt: Date.parse(row.updated_at),
  };
}
