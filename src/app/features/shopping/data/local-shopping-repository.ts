import { StopWatching } from '../../../core/data/stop-watching';
import { Injectable } from '@angular/core';
import { ShoppingItem } from '../shopping-item';
import { createSampleItems } from './sample-items';
import { RemoteItemChange, ShoppingRepository } from './shopping-repository';

const STORAGE_KEY = 'holmal.mock.items';

/**
 * Mock backend: keeps items in the browser's localStorage, seeded with sample data.
 * The mock has a single list, so list ids are ignored.
 * Open the app in two tabs to see "live" updates between them.
 */
@Injectable()
export class LocalShoppingRepository extends ShoppingRepository {
  async loadItems(): Promise<ShoppingItem[]> {
    const storedItems = localStorage.getItem(STORAGE_KEY);
    if (storedItems) {
      return JSON.parse(storedItems) as ShoppingItem[];
    }

    const sampleItems = createSampleItems();
    this.writeAll(sampleItems);
    return sampleItems;
  }

  async saveItem(_listId: string, item: ShoppingItem): Promise<void> {
    const otherItems = this.readAll().filter((storedItem) => storedItem.id !== item.id);
    this.writeAll([...otherItems, item]);
  }

  async deleteItem(itemId: string): Promise<void> {
    this.writeAll(this.readAll().filter((storedItem) => storedItem.id !== itemId));
  }

  watchChanges(_listId: string, onChange: (change: RemoteItemChange) => void): StopWatching {
    // The storage event only fires in *other* tabs, just like a change by another person.
    const reportChanges = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) {
        return;
      }
      const before = parseItems(event.oldValue);
      const after = parseItems(event.newValue);
      for (const item of after) {
        onChange({ kind: 'saved', item });
      }
      for (const item of before.filter((old) => !after.some((current) => current.id === old.id))) {
        onChange({ kind: 'deleted', itemId: item.id });
      }
    };
    window.addEventListener('storage', reportChanges);
    return () => window.removeEventListener('storage', reportChanges);
  }

  private readAll(): ShoppingItem[] {
    return parseItems(localStorage.getItem(STORAGE_KEY));
  }

  private writeAll(items: ShoppingItem[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
}

function parseItems(json: string | null): ShoppingItem[] {
  return JSON.parse(json ?? '[]') as ShoppingItem[];
}
