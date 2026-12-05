import { Injectable } from '@angular/core';
import { ShoppingItem } from '../shopping-item';
import { createSampleItems } from './sample-items';
import { ShoppingRepository } from './shopping-repository';

const STORAGE_KEY = 'holmal.mock.items';

/** Mock backend: keeps items in the browser's localStorage, seeded with sample data. */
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

  async saveItem(item: ShoppingItem): Promise<void> {
    const otherItems = this.readAll().filter((storedItem) => storedItem.id !== item.id);
    this.writeAll([...otherItems, item]);
  }

  async deleteItem(itemId: string): Promise<void> {
    this.writeAll(this.readAll().filter((storedItem) => storedItem.id !== itemId));
  }

  private readAll(): ShoppingItem[] {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as ShoppingItem[];
  }

  private writeAll(items: ShoppingItem[]): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
}
