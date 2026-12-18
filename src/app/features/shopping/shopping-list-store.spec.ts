import { StopWatching } from '../../core/data/stop-watching';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth-service';
import { RemoteItemChange, ShoppingRepository } from './data/shopping-repository';
import { newShoppingItem, ShoppingItem } from './shopping-item';
import { ShoppingListStore } from './shopping-list-store';

class InMemoryShoppingRepository extends ShoppingRepository {
  private reportRemoteChange?: (change: RemoteItemChange) => void;

  constructor(private readonly initialItems: ShoppingItem[]) {
    super();
  }
  async loadItems(): Promise<ShoppingItem[]> {
    return this.initialItems;
  }
  async saveItem(): Promise<void> {}
  async deleteItem(): Promise<void> {}
  async markListSeen(): Promise<number | null> {
    return this.previouslySeenAt;
  }
  previouslySeenAt: number | null = null;
  watchChanges(_listId: string, onChange: (change: RemoteItemChange) => void): StopWatching {
    this.reportRemoteChange = onChange;
    return () => (this.reportRemoteChange = undefined);
  }

  /** Simulates another family member changing the list. */
  simulateRemoteChange(change: RemoteItemChange): void {
    this.reportRemoteChange?.(change);
  }
}

let repository: InMemoryShoppingRepository;

const ME = 'user-me';

async function createStore(
  initialItems: ShoppingItem[] = [],
  previouslySeenAt: number | null = null,
): Promise<ShoppingListStore> {
  repository = new InMemoryShoppingRepository(initialItems);
  repository.previouslySeenAt = previouslySeenAt;
  TestBed.configureTestingModule({
    providers: [
      { provide: ShoppingRepository, useValue: repository },
      { provide: AuthService, useValue: { user: signal({ id: ME, email: 'me@example.com' }) } },
    ],
  });
  const store = TestBed.inject(ShoppingListStore);
  await store.openList('list-1');
  return store;
}

function boughtItem(name: string): ShoppingItem {
  return newShoppingItem(name, { id: `id-${name}`, isDone: true, updatedAt: 0 });
}

describe('ShoppingListStore', () => {
  it('adds a new item with a normalized name', async () => {
    const store = await createStore();

    const result = store.addItem('  milch ');

    expect(result?.outcome).toBe('added');
    expect(store.openItems().map((item) => item.name)).toEqual(['Milch']);
  });

  it('ignores empty input', async () => {
    const store = await createStore();

    expect(store.addItem('   ')).toBeNull();
    expect(store.openItems()).toEqual([]);
  });

  it('does not add the same item twice', async () => {
    const store = await createStore();
    store.addItem('Milch');

    const result = store.addItem('milch');

    expect(result?.outcome).toBe('already-on-list');
    expect(store.openItems().length).toBe(1);
  });

  it('puts a bought item back instead of creating a duplicate', async () => {
    const store = await createStore([boughtItem('Butter')]);

    const result = store.addItem('Butter');

    expect(result?.outcome).toBe('put-back');
    expect(result?.item.id).toBe('id-Butter');
    expect(store.doneItems()).toEqual([]);
  });

  it('moves checked-off items to the done items', async () => {
    const store = await createStore();
    const added = store.addItem('Milch');

    store.toggleDone(added!.item.id);

    expect(store.openItems()).toEqual([]);
    expect(store.doneItems().map((item) => item.name)).toEqual(['Milch']);
  });

  it('undoes the last change', async () => {
    const store = await createStore();
    const added = store.addItem('Milch');
    store.removeItem(added!.item.id);

    store.undoLastChange();

    expect(store.openItems().map((item) => item.name)).toEqual(['Milch']);
  });

  it('suggests recently bought items first and skips items already on the list', async () => {
    const store = await createStore([boughtItem('Mangos')]);
    store.addItem('Milch');

    const suggestions = store.suggestionsFor('m');

    expect(suggestions[0]).toBe('Mangos');
    expect(suggestions).not.toContain('Milch');
  });

  it('merges changes made by others', async () => {
    const store = await createStore([boughtItem('Butter')]);

    repository.simulateRemoteChange({
      kind: 'saved',
      item: newShoppingItem('Brot', { id: 'id-Brot' }),
    });
    repository.simulateRemoteChange({ kind: 'deleted', itemId: 'id-Butter' });

    expect(store.openItems().map((item) => item.name)).toEqual(['Brot']);
    expect(store.doneItems()).toEqual([]);
  });

  describe('new items', () => {
    const LAST_VISIT = 1_000;

    it('highlights items others or the meal plan added since the last visit', async () => {
      const store = await createStore(
        [
          newShoppingItem('Brot', {
            id: 'by-partner',
            createdBy: 'user-partner',
            createdAt: 2_000,
          }),
          newShoppingItem('Linsen', {
            id: 'by-plan',
            createdBy: ME,
            addedByPlan: true,
            createdAt: 2_000,
          }),
          newShoppingItem('Milch', { id: 'by-me', createdBy: ME, createdAt: 2_000 }),
          newShoppingItem('Eier', { id: 'old', createdBy: 'user-partner', createdAt: 500 }),
        ],
        LAST_VISIT,
      );

      expect([...store.newItemIds()].sort()).toEqual(['by-partner', 'by-plan']);
    });

    it('highlights nothing on the very first visit', async () => {
      const store = await createStore(
        [newShoppingItem('Brot', { createdBy: 'user-partner', createdAt: 2_000 })],
        null,
      );

      expect(store.newItemIds().size).toBe(0);
    });

    it('keeps the meal hint when a live update arrives without it', async () => {
      const meal = { title: 'Linsencurry', date: '2026-12-07' };
      const store = await createStore([
        newShoppingItem('Linsen', { id: 'linsen', addedByPlan: true, neededFor: [meal] }),
      ]);

      repository.simulateRemoteChange({
        kind: 'saved',
        item: newShoppingItem('Rote Linsen', { id: 'linsen', addedByPlan: true }),
      });

      expect(store.openItems()[0].neededFor).toEqual([meal]);
    });
  });

  describe('bulk actions', () => {
    it('marks the ingredients of a dish, including ones already on the list', async () => {
      const store = await createStore();
      store.addItem('Zwiebeln');

      store.addItems(['Hackfleisch', 'Zwiebeln'], { dish: 'Lasagne' });

      expect(store.openItems().map((item) => [item.name, item.dish])).toEqual([
        ['Hackfleisch', 'Lasagne'],
        ['Zwiebeln', 'Lasagne'],
      ]);
    });

    it('adds several items at once and undoes them together', async () => {
      const store = await createStore([boughtItem('Butter')]);
      store.addItem('Milch');

      const results = store.addItems(['Eier', 'Butter', 'Milch']);

      expect(results.map((result) => result.outcome)).toEqual([
        'added',
        'put-back',
        'already-on-list',
      ]);
      store.undoLastChange();
      expect(store.openItems().map((item) => item.name)).toEqual(['Milch']);
      expect(store.doneItems().map((item) => item.name)).toEqual(['Butter']);
    });

    it('checks off several items and undoes them together', async () => {
      const store = await createStore();
      const ids = ['Milch', 'Brot', 'Eier'].map((name) => store.addItem(name)!.item.id);

      store.checkOffItems(ids.slice(0, 2));
      expect(store.openItems().map((item) => item.name)).toEqual(['Eier']);

      store.undoLastChange();
      expect(
        store
          .openItems()
          .map((item) => item.name)
          .sort(),
      ).toEqual(['Brot', 'Eier', 'Milch']);
    });

    it('deletes several items and undoes them together', async () => {
      const store = await createStore();
      const ids = ['Milch', 'Brot'].map((name) => store.addItem(name)!.item.id);

      store.removeItems(ids);
      expect(store.openItems()).toEqual([]);

      store.undoLastChange();
      expect(store.openItems().length).toBe(2);
    });

    it('clears all done items', async () => {
      const store = await createStore([boughtItem('Butter'), boughtItem('Käse')]);
      store.addItem('Milch');

      expect(store.clearDone()).toBe(2);
      expect(store.doneItems()).toEqual([]);
      expect(store.openItems().map((item) => item.name)).toEqual(['Milch']);
    });
  });

  describe('order', () => {
    let now: number;

    beforeEach(() => {
      now = 1_000;
      vi.spyOn(Date, 'now').mockImplementation(() => now);
    });
    afterEach(() => vi.restoreAllMocks());

    function addAt(store: ShoppingListStore, name: string, time: number): string {
      now = time;
      return store.addItem(name)!.item.id;
    }

    const openNames = (store: ShoppingListStore) => store.openItems().map((item) => item.name);

    it('shows the newest items first', async () => {
      const store = await createStore();
      addAt(store, 'Milch', 1_000);
      addAt(store, 'Brot', 2_000);
      addAt(store, 'Eier', 3_000);

      expect(openNames(store)).toEqual(['Eier', 'Brot', 'Milch']);
    });

    it('puts a bought item back at the top', async () => {
      const store = await createStore([boughtItem('Butter')]);
      addAt(store, 'Milch', 2_000);
      addAt(store, 'Butter', 3_000);

      expect(openNames(store)).toEqual(['Butter', 'Milch']);
    });

    it('moves an item that is reopened from "Erledigt" to the top', async () => {
      const store = await createStore();
      const milk = addAt(store, 'Milch', 1_000);
      addAt(store, 'Brot', 2_000);
      store.toggleDone(milk);

      now = 3_000;
      store.toggleDone(milk);

      expect(openNames(store)).toEqual(['Milch', 'Brot']);
    });

    it('keeps the position when an item is renamed', async () => {
      const store = await createStore();
      const milk = addAt(store, 'Milch', 1_000);
      addAt(store, 'Brot', 2_000);

      now = 3_000;
      store.renameItem(milk, 'Hafermilch');

      expect(openNames(store)).toEqual(['Brot', 'Hafermilch']);
    });
  });
});
