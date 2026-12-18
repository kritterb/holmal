import { StopWatching } from '../../../core/data/stop-watching';
import { Injectable } from '@angular/core';
import { newShoppingItem, ShoppingItem } from '../shopping-item';
import { createSampleItems } from './sample-items';
import { RemoteItemChange, ShoppingRepository } from './shopping-repository';

const STORAGE_KEY = 'holmal.mock.items';
const SEEN_KEY = 'holmal.mock.listSeenAt';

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
      return parseItems(storedItems);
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

  async markListSeen(): Promise<number | null> {
    const previouslySeenAt = localStorage.getItem(SEEN_KEY);
    localStorage.setItem(SEEN_KEY, String(Date.now()));
    return previouslySeenAt ? Number(previouslySeenAt) : null;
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

/** Fills in fields that items stored by older versions of the app don't have yet. */
function parseItems(json: string | null): ShoppingItem[] {
  const storedItems = JSON.parse(json ?? '[]') as Partial<ShoppingItem>[];
  return storedItems.map((stored) => {
    const createdAt = stored.createdAt ?? stored.updatedAt;
    return newShoppingItem(stored.name ?? '', { createdAt, listedAt: createdAt, ...stored });
  });
}
