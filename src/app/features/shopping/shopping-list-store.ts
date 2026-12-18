import { computed, DOCUMENT, inject, Service, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth-service';
import { StopWatching } from '../../core/data/stop-watching';
import { Subject } from 'rxjs';
import { COMMON_ITEMS } from './common-items';
import { RemoteItemChange, ShoppingRepository } from './data/shopping-repository';
import {
  byListingTime,
  newShoppingItem,
  normalizeItemName,
  ShoppingItem,
  withListingTime,
} from './shopping-item';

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

/** Live updates arrive one item at a time; wait a moment before reloading the meal hints. */
const MEAL_HINT_RELOAD_DELAY_MS = 500;

/**
 * State of the shopping list that is currently open.
 * - Own changes show up immediately and are saved in the background (optimistic updates).
 * - Changes by others arrive live and are merged in.
 * - When the app comes back to the foreground or online, the list is reloaded,
 *   in case live updates were missed in the meantime.
 * - Each visit is recorded, so items that are new since the last visit can be highlighted.
 */
@Service()
export class ShoppingListStore {
  private readonly repository = inject(ShoppingRepository);
  private readonly auth = inject(AuthService);
  private readonly document = inject(DOCUMENT);

  private readonly items = signal<ShoppingItem[]>([]);
  /** The changes the next undo reverts: one item, or several from a bulk action. */
  private readonly lastChanges = signal<ItemChange[]>([]);
  private readonly syncFailedEvents = new Subject<void>();
  /** When the user saw the list before the current visit; null on the first visit ever. */
  private readonly previouslySeenAt = signal<number | null>(null);

  private openListId: string | null = null;
  private stopWatchingChanges?: StopWatching;
  private mealHintReloadTimer?: ReturnType<typeof setTimeout>;

  readonly isLoaded = signal(false);

  /** Items still to buy, the ones put on the list most recently first. */
  readonly openItems = computed(() => byListingTime(this.items().filter((item) => !item.isDone)));

  /** Checked-off items, most recently checked first. They also feed the suggestions. */
  readonly doneItems = computed(() =>
    this.items()
      .filter((item) => item.isDone)
      .sort((a, b) => b.updatedAt - a.updatedAt),
  );

  /**
   * Open items that are new since the user's previous visit: added by the meal plan
   * or by someone else. Their own additions are not highlighted.
   */
  readonly newItemIds = computed<ReadonlySet<string>>(() => {
    const seenAt = this.previouslySeenAt();
    const myUserId = this.auth.user()?.id;
    if (seenAt === null) {
      return new Set(); // first visit: nothing to compare with
    }
    return new Set(
      this.openItems()
        .filter(
          (item) => item.createdAt > seenAt && (item.addedByPlan || item.createdBy !== myUserId),
        )
        .map((item) => item.id),
    );
  });

  /** Emits when loading or saving failed, e.g. because the phone is offline. */
  readonly syncFailed = this.syncFailedEvents.asObservable();

  constructor() {
    const window = this.document.defaultView;
    window?.addEventListener('online', () => void this.reload());
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') {
        void this.startVisit();
        void this.reload();
      }
    });
  }

  /** Shows the given list: loads its items and starts listening for changes by others. */
  async openList(listId: string): Promise<void> {
    if (listId === this.openListId) {
      // Coming back to the list (e.g. from the meal plan): pick up what changed meanwhile.
      await Promise.all([this.startVisit(), this.reload()]);
      return;
    }
    this.closeList();
    this.openListId = listId;
    this.stopWatchingChanges = this.repository.watchChanges(listId, (change) =>
      this.applyRemoteChange(change),
    );
    await Promise.all([this.startVisit(), this.reload()]);
  }

  closeList(): void {
    this.stopWatchingChanges?.();
    this.stopWatchingChanges = undefined;
    this.openListId = null;
    this.items.set([]);
    this.lastChanges.set([]);
    this.previouslySeenAt.set(null);
    this.isLoaded.set(false);
    clearTimeout(this.mealHintReloadTimer);
  }

  /**
   * Puts an item on the list. If it was bought before, the old entry
   * is reused instead of creating a duplicate. Returns null for empty input.
   */
  addItem(rawName: string): AddResult | null {
    return this.addItems([rawName])[0] ?? null;
  }

  /**
   * Puts several items on the list at once (one undo for all); skips empty names.
   * `dish` marks them as ingredients for a dish ("Für Lasagne").
   */
  addItems(
    rawNames: readonly string[],
    { dish = null }: { dish?: string | null } = {},
  ): AddResult[] {
    const names = rawNames.map(normalizeItemName).filter((name) => name !== '');
    const planned = [...new Set(names)].map((name) => this.planAdding(name, dish));

    this.commit(planned.flatMap(({ change }) => (change ? [change] : [])));
    return planned.map(({ result }) => result);
  }

  private planAdding(
    name: string,
    dish: string | null,
  ): { result: AddResult; change: ItemChange | null } {
    const existingItem = this.findByName(name);

    if (existingItem && !existingItem.isDone) {
      // Already on the list, but now also needed for a dish: show that too.
      const isNowForDish = dish !== null && existingItem.dish === null;
      const item = isNowForDish ? this.withTimestamp({ ...existingItem, dish }) : existingItem;
      return {
        result: { outcome: 'already-on-list', item },
        change: isNowForDish ? { before: existingItem, after: item } : null,
      };
    }

    if (existingItem) {
      const itemBackOnList = this.withTimestamp({ ...existingItem, isDone: false, dish });
      return {
        result: { outcome: 'put-back', item: itemBackOnList },
        change: { before: existingItem, after: itemBackOnList },
      };
    }

    const newItem = newShoppingItem(name, { createdBy: this.auth.user()?.id ?? null, dish });
    return {
      result: { outcome: 'added', item: newItem },
      change: { before: null, after: newItem },
    };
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
      this.commit([{ before: item, after: null }]);
    }
  }

  /** Checks off several items at once (one undo for all). */
  checkOffItems(itemIds: Iterable<string>): void {
    this.commit(
      this.findAll(itemIds)
        .filter((item) => !item.isDone)
        .map((item) => ({ before: item, after: this.withTimestamp({ ...item, isDone: true }) })),
    );
  }

  /** Deletes several items at once (one undo for all). */
  removeItems(itemIds: Iterable<string>): void {
    this.commit(this.findAll(itemIds).map((item) => ({ before: item, after: null })));
  }

  /** Deletes everything in "Erledigt". Returns how many items were removed. */
  clearDone(): number {
    const doneItems = this.doneItems();
    this.removeItems(doneItems.map((item) => item.id));
    return doneItems.length;
  }

  undoLastChange(): void {
    const reverted = this.lastChanges().map((change) => ({
      before: change.after,
      after: change.before,
    }));
    this.commit(reverted, { recordForUndo: false });
    this.lastChanges.set([]);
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

  /** Remembers the previous visit (for highlighting) and records this one. */
  private async startVisit(): Promise<void> {
    const listId = this.openListId;
    if (!listId) {
      return;
    }
    try {
      const previouslySeenAt = await this.repository.markListSeen(listId);
      if (listId === this.openListId) {
        this.previouslySeenAt.set(previouslySeenAt);
      }
    } catch {
      // Highlighting is a nice-to-have; the list works without it.
    }
  }

  private applyRemoteChange(change: RemoteItemChange): void {
    if (change.kind === 'saved') {
      const known = this.findById(change.item.id);
      // Live updates don't say which meals an item is for: keep what we knew, or fetch it.
      const neededFor =
        change.item.neededFor.length > 0 ? change.item.neededFor : (known?.neededFor ?? []);
      this.items.update((items) => upsert(items, { ...change.item, neededFor }));
      if (change.item.addedByPlan && neededFor.length === 0) {
        this.reloadMealHintsSoon();
      }
    } else {
      this.items.update((items) => items.filter((item) => item.id !== change.itemId));
    }
  }

  private reloadMealHintsSoon(): void {
    clearTimeout(this.mealHintReloadTimer);
    this.mealHintReloadTimer = setTimeout(() => void this.reload(), MEAL_HINT_RELOAD_DELAY_MS);
  }

  private changeItem(itemId: string, change: (item: ShoppingItem) => ShoppingItem): void {
    const item = this.findById(itemId);
    if (item) {
      this.commit([{ before: item, after: this.withTimestamp(change(item)) }]);
    }
  }

  /** Applies changes to the UI state, saves them and remembers them for undo. */
  private commit(changes: ItemChange[], { recordForUndo = true } = {}): void {
    const listId = this.openListId;
    if (!listId || changes.length === 0) {
      return;
    }

    for (const { before, after } of changes) {
      if (after) {
        const changedItem = withListingTime(before, after);
        this.items.update((items) => upsert(items, changedItem));
        this.saveInBackground(this.repository.saveItem(listId, changedItem));
      } else if (before) {
        this.items.update((items) => items.filter((item) => item.id !== before.id));
        this.saveInBackground(this.repository.deleteItem(before.id));
      }
    }

    if (recordForUndo) {
      this.lastChanges.set(changes);
    }
  }

  private saveInBackground(saving: Promise<void>): void {
    saving.catch(() => this.syncFailedEvents.next());
  }

  private findAll(itemIds: Iterable<string>): ShoppingItem[] {
    const ids = new Set(itemIds);
    return this.items().filter((item) => ids.has(item.id));
  }

  private findById(itemId: string): ShoppingItem | undefined {
    return this.items().find((item) => item.id === itemId);
  }

  private findByName(name: string): ShoppingItem | undefined {
    return this.items().find((item) => item.name.toLowerCase() === name.toLowerCase());
  }

  private withTimestamp(item: ShoppingItem): ShoppingItem {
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
