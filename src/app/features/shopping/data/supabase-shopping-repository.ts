import { StopWatching } from '../../../core/data/stop-watching';
import { inject, Injectable } from '@angular/core';
import { Tables } from '../../../core/supabase/database.types';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import { PlannedMealRef, ShoppingItem } from '../shopping-item';
import { RemoteItemChange, ShoppingRepository } from './shopping-repository';

type ItemRow = Tables<'shopping_items'>;

// Includes the planned meals each item is needed for (via shopping_item_meals).
const ITEM_COLUMNS =
  'id, name, is_done, updated_at, created_at, listed_at, created_by, added_by_plan, dish, shopping_item_meals (meals (title, meal_date))';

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
    return data.map((row) =>
      toShoppingItem(
        row,
        row.shopping_item_meals.flatMap((link) =>
          link.meals ? [{ title: link.meals.title, date: link.meals.meal_date }] : [],
        ),
      ),
    );
  }

  async markListSeen(listId: string): Promise<number | null> {
    const { data: previouslySeenAt, error } = await this.supabase.rpc('mark_list_seen', {
      target_list_id: listId,
    });
    if (error) {
      throw error;
    }
    return previouslySeenAt ? Date.parse(previouslySeenAt) : null;
  }

  async saveItem(listId: string, item: ShoppingItem): Promise<void> {
    const { error } = await this.supabase.from('shopping_items').upsert({
      id: item.id,
      list_id: listId,
      name: item.name,
      is_done: item.isDone,
      dish: item.dish,
    });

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

/** Live updates don't include the meals; the store keeps or reloads them. */
function toShoppingItem(
  row: Pick<
    ItemRow,
    | 'id'
    | 'name'
    | 'is_done'
    | 'updated_at'
    | 'created_at'
    | 'listed_at'
    | 'created_by'
    | 'added_by_plan'
    | 'dish'
  >,
  neededFor: PlannedMealRef[] = [],
): ShoppingItem {
  return {
    id: row.id,
    name: row.name,
    isDone: row.is_done,
    updatedAt: Date.parse(row.updated_at),
    createdAt: Date.parse(row.created_at),
    listedAt: Date.parse(row.listed_at),
    createdBy: row.created_by,
    addedByPlan: row.added_by_plan,
    neededFor,
    dish: row.dish,
  };
}
