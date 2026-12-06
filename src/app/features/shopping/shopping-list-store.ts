import { StopWatching } from '../../core/data/stop-watching';
import { computed, DOCUMENT, inject, Service, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { COMMON_ITEMS } from './common-items';
import { RemoteItemChange, ShoppingRepository } from './data/shopping-repository';
import { normalizeItemName, ShoppingItem } from './shopping-item';

export type AddOutcome = 'added' | 'put-back' | 'already-on-list';

export interface AddResult {
  outcome: AddOutcome;
  item: ShoppingItem;
}

/** One change to a single item: created (before = null), updated, or deleted (after = null). */
interface ItemChange {
  before: ShoppingItem | null;
  after: ShoppingItem | null;
}

const SUGGESTION_LIMIT = 6;

/**
 * State of the shopping list that is currently open.
 * - Own changes show up immediately and are saved in the background (optimistic updates).
 * - Changes by others arrive live and are merged in.
 * - When the app comes back to the foreground or online, the list is reloaded,
 *   in case live updates were missed in the meantime.
 */
@Service()
export class ShoppingListStore {
  private readonly repository = inject(ShoppingRepository);
  private readonly document = inject(DOCUMENT);

  private readonly items = signal<ShoppingItem[]>([]);
  private readonly lastChange = signal<ItemChange | null>(null);
  private readonly syncFailedEvents = new Subject<void>();

  private openListId: string | null = null;
  private stopWatchingChanges?: StopWatching;

  readonly isLoaded = signal(false);

  /** Items still to buy, in the order they were added. */
  readonly openItems = computed(() => this.items().filter((item) => !item.isDone));

  /** Checked-off items, most recently checked first. They also feed the suggestions. */
  readonly doneItems = computed(() =>
    this.items()
      .filter((item) => item.isDone)
      .sort((a, b) => b.updatedAt - a.updatedAt),
  );

  /** Emits when loading or saving failed, e.g. because the phone is offline. */
  readonly syncFailed = this.syncFailedEvents.asObservable();

  constructor() {
    const window = this.document.defaultView;
    window?.addEventListener('online', () => void this.reload());
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') {
        void this.reload();
      }
    });
  }

  /** Shows the given list: loads its items and starts listening for changes by others. */
  async openList(listId: string): Promise<void> {
    if (listId === this.openListId) {
      // Coming back to the list (e.g. from the meal plan): pick up what changed meanwhile.
      await this.reload();
      return;
    }
    this.closeList();
    this.openListId = listId;
    this.stopWatchingChanges = this.repository.watchChanges(listId, (change) =>
      this.applyRemoteChange(change),
    );
    await this.reload();
  }

  closeList(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = undefined;
    this.openListId = null;
    this.items.set([]);
    this.lastChange.set(null);
    this.isLoaded.set(false);
  }

  /**
   * Puts an item on the list. If it was bought before, the old entry
   * is reused instead of creating a duplicate. Returns null for empty input.
   */
  addItem(rawName: string): AddResult | null {
    const name = normalizeItemName(rawName);
    if (!name) {
      return null;
    }

    const existingItem = this.findByName(name);

    if (existingItem && !existingItem.isDone) {
      return { outcome: 'already-on-list', item: existingItem };
    }

    if (existingItem) {
      const itemBackOnList = this.withTimestamp({ ...existingItem, isDone: false });
      this.commit({ before: existingItem, after: itemBackOnList });
      return { outcome: 'put-back', item: itemBackOnList };
    }

    const newItem = this.withTimestamp({
      id: crypto.randomUUID(),
      name,
      isDone: false,
    });
    this.commit({ before: null, after: newItem });
    return { outcome: 'added', item: newItem };
  }

  toggleDone(itemId: string): void {
    this.changeItem(itemId, (item) => ({ ...item, isDone: !item.isDone }));
  }

  renameItem(itemId: string, newName: string): void {
    const name = normalizeItemName(newName);
    if (name) {
      this.changeItem(itemId, (item) => ({ ...item, name }));
    }
  }

  removeItem(itemId: string): void {
    const item = this.findById(itemId);
    if (item) {
      this.commit({ before: item, after: null });
    }
  }

  undoLastChange(): void {
    const change = this.lastChange();
    if (!change) {
      return;
    }
    this.commit({ before: change.after, after: change.before }, { recordForUndo: false });
    this.lastChange.set(null);
  }

  /** Item names matching the input: things you bought before first, then common groceries. */
  suggestionsFor(input: string): string[] {
    const search = input.trim().toLowerCase();
    if (!search) {
      return [];
    }

    const namesOnList = new Set(this.openItems().map((item) => item.name.toLowerCase()));
    const knownNames = [...this.doneItems().map((item) => item.name), ...COMMON_ITEMS];
    const candidates = unique(knownNames).filter((name) => !namesOnList.has(name.toLowerCase()));

    const startsWithSearch = candidates.filter((name) => name.toLowerCase().startsWith(search));
    const containsSearch = candidates.filter(
      (name) => !name.toLowerCase().startsWith(search) && name.toLowerCase().includes(search),
    );
    return [...startsWithSearch, ...containsSearch].slice(0, SUGGESTION_LIMIT);
  }

  private async reload(): Promise<void> {
    const listId = this.openListId;
    if (!listId) {
      return;
    }
    try {
      const items = await this.repository.loadItems(listId);
      if (listId === this.openListId) {
        this.items.set(items);
        this.isLoaded.set(true);
      }
    } catch {
      this.syncFailedEvents.next();
    }
  }

  private applyRemoteChange(change: RemoteItemChange): void {
    if (change.kind === 'saved') {
      this.items.update((items) => upsert(items, change.item));
    } else {
      this.items.update((items) => items.filter((item) => item.id !== change.itemId));
    }
  }

  private changeItem(itemId: string, change: (item: ShoppingItem) => ShoppingItem): void {
    const item = this.findById(itemId);
    if (item) {
      this.commit({ before: item, after: this.withTimestamp(change(item)) });
    }
  }

  /** Applies a change to the UI state, saves it and remembers it for undo. */
  private commit(change: ItemChange, { recordForUndo = true } = {}): void {
    const { before, after } = change;
    const listId = this.openListId;
    if (!listId) {
      return;
    }

    if (after) {
      this.items.update((items) => upsert(items, after));
      this.saveInBackground(this.repository.saveItem(listId, after));
    } else if (before) {
      this.items.update((items) => items.filter((item) => item.id !== before.id));
      this.saveInBackground(this.repository.deleteItem(before.id));
    }

    if (recordForUndo) {
      this.lastChange.set(change);
    }
  }

  private saveInBackground(saving: Promise<void>): void {
    saving.catch(() => this.syncFailedEvents.next());
  }

  private findById(itemId: string): ShoppingItem | undefined {
    return this.items().find((item) => item.id === itemId);
  }

  private findByName(name: string): ShoppingItem | undefined {
    return this.items().find((item) => item.name.toLowerCase() === name.toLowerCase());
  }

  private withTimestamp(item: Omit<ShoppingItem, 'updatedAt'>): ShoppingItem {
    return { ...item, updatedAt: Date.now() };
  }
}

/** Replaces the item with the same id in place, or appends it. */
function upsert(items: ShoppingItem[], changedItem: ShoppingItem): ShoppingItem[] {
  const exists = items.some((item) => item.id === changedItem.id);
  return exists
    ? items.map((item) => (item.id === changedItem.id ? changedItem : item))
    : [...items, changedItem];
}

function unique(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = name.toLowerCase();
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
