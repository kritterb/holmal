import { StopWatching } from '../../core/data/stop-watching';
import { TestBed } from '@angular/core/testing';
import { RemoteItemChange, ShoppingRepository } from './data/shopping-repository';
import { ShoppingItem } from './shopping-item';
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

async function createStore(initialItems: ShoppingItem[] = []): Promise<ShoppingListStore> {
  repository = new InMemoryShoppingRepository(initialItems);
  TestBed.configureTestingModule({
    providers: [{ provide: ShoppingRepository, useValue: repository }],
  });
  const store = TestBed.inject(ShoppingListStore);
  await store.openList('list-1');
  return store;
}

function boughtItem(name: string): ShoppingItem {
  return { id: `id-${name}`, name, isDone: true, updatedAt: 0 };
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
      item: { id: 'id-Brot', name: 'Brot', isDone: false, updatedAt: 1 },
    });
    repository.simulateRemoteChange({ kind: 'deleted', itemId: 'id-Butter' });

    expect(store.openItems().map((item) => item.name)).toEqual(['Brot']);
    expect(store.doneItems()).toEqual([]);
  });
});
