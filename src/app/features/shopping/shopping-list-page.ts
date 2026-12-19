import { Component, computed, DOCUMENT, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { joinNames } from '../../shared/join-names';
import { HouseholdMenu } from '../household/components/household-menu';
import { HouseholdMembersStore } from '../household/household-members-store';
import { HouseholdStore } from '../household/household-store';
import { AddItemBar } from './components/add-item-bar';
import { DoneSection } from './components/done-section';
import { DragSelect, DragSelectChange } from './components/drag-select';
import { ItemRow } from './components/item-row';
import { shouldShowWhileScrolling } from './components/hide-on-scroll';
import { QuickAddButtons } from './components/quick-add-buttons';
import { UndoToast } from './components/undo-toast';
import { ShoppingItem } from './shopping-item';
import { AddOutcome, AddResult, ShoppingListStore } from './shopping-list-store';
import { ItemInput } from './item-input';
import { SpeechProblem, SpeechRecognizer } from '../../core/speech/speech-recognizer';

interface Toast {
  message: string;
  canUndo: boolean;
}

const TOAST_DURATION_MS = 4000;

const SPEECH_PROBLEM_KEYS: Record<SpeechProblem, string> = {
  'not-allowed': 'speech.notAllowed',
  'no-speech': 'speech.noSpeech',
  unavailable: 'speech.unavailable',
};

const TOAST_KEY_BY_OUTCOME: Record<AddOutcome, string> = {
  added: 'toast.added',
  'put-back': 'toast.putBack',
  'already-on-list': 'toast.alreadyOnList',
};

/**
 * The one screen of the MVP: adding, checking off and editing all happen here.
 * Open items on top, checked-off items below in "Erledigt".
 */
@Component({
  selector: 'app-shopping-list-page',
  imports: [
    AddItemBar,
    DoneSection,
    DragSelect,
    HouseholdMenu,
    ItemRow,
    QuickAddButtons,
    TranslocoPipe,
    UndoToast,
  ],
  templateUrl: './shopping-list-page.html',
  host: { '(window:scroll)': 'updateQuickButtons()' },
})
export class ShoppingListPage {
  protected readonly store = inject(ShoppingListStore);
  private readonly householdStore = inject(HouseholdStore);
  private readonly membersStore = inject(HouseholdMembersStore);
  protected readonly activeList = this.householdStore.activeList;
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  protected readonly itemInput = inject(ItemInput);
  protected readonly speech = inject(SpeechRecognizer);
  private readonly addBar = viewChild(AddItemBar);
  /** The floating buttons at the bottom; they slide away while scrolling down. */
  protected readonly areQuickButtonsShowing = signal(true);
  private lastScrollTop = 0;

  protected readonly newItemText = signal('');
  protected readonly suggestions = computed(() => this.store.suggestionsFor(this.newItemText()));
  protected readonly toast = signal<Toast | null>(null);
  /** The keyboard is open for the add field; it would cover a toast at the bottom. */
  protected readonly isTyping = signal(false);
  protected readonly toastBelowInput = computed(() => (this.isTyping() ? this.toast() : null));
  protected readonly toastAtBottom = computed(() => (this.isTyping() ? null : this.toast()));

  /** Selection mode: pick several items, then check them off or delete them together. */
  protected readonly isSelecting = signal(false);
  protected readonly selectedIds = signal<ReadonlySet<string>>(new Set());

  /** E.g. "Anna ist auch gerade hier", or null when nobody else has the app open. */
  protected readonly othersOnlineText = computed(() => {
    const names = this.membersStore.othersOnline().map((member) => member.displayName);
    if (names.length === 0) {
      return null;
    }
    const key = names.length === 1 ? 'members.alsoHere.one' : 'members.alsoHere.other';
    const and = this.transloco.translate('members.and');
    return this.transloco.translate(key, { names: joinNames(names, and) });
  });

  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const list = this.activeList();
      if (list) {
        void this.store.openList(list.id);
      }
    });

    effect(() => {
      const household = this.householdStore.household();
      if (household) {
        void this.membersStore.connect(household.id);
      }
    });

    this.store.syncFailed
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.showToast(this.transloco.translate('toast.syncFailed'), false));
  }

  protected updateQuickButtons(): void {
    const root = this.document.documentElement;
    const top = root.scrollTop;
    const maxTop = root.scrollHeight - root.clientHeight;
    this.areQuickButtonsShowing.update((isShowing) =>
      shouldShowWhileScrolling(this.lastScrollTop, { top, maxTop }, isShowing),
    );
    this.lastScrollTop = top;
  }

  /** The floating "+" at the bottom: jump into the input at the top (opens the keyboard). */
  protected focusAddInput(): void {
    this.addBar()?.focusInput();
  }

  /** The floating microphone at the bottom. */
  protected toggleListening(): void {
    void this.addBar()?.toggleListening();
  }

  protected addTypedItems(text: string): void {
    void this.addFrom(text, 'typed');
  }

  protected addSpokenItems(text: string): void {
    void this.addFrom(text, 'spoken');
  }

  protected showSpeechProblem(problem: SpeechProblem): void {
    this.showToast(this.transloco.translate(SPEECH_PROBLEM_KEYS[problem]), false);
  }

  private async addFrom(text: string, source: 'typed' | 'spoken'): Promise<void> {
    const toAdd = await this.itemInput.read(text, source);
    if (!toAdd) {
      this.showToast(this.transloco.translate('toast.aiUnavailable'), false);
      return;
    }
    const results = this.store.addItems(toAdd.names, { dish: toAdd.dish });
    if (results.length === 0) {
      return;
    }
    const isOnListNow = results.some((result) => result.outcome !== 'already-on-list');
    const message = toAdd.dish
      ? this.describeDish(toAdd.dish, toAdd.pantryItems)
      : this.describeAdding(results);
    this.showToast(message, isOnListNow);
    if (isOnListNow) {
      this.showTopOfList();
    }
  }

  /** "Zutaten für Lasagne auf der Liste. Salz und Olivenöl habt ihr sicher da." */
  private describeDish(dish: string, pantryItems: string[]): string {
    const added = this.transloco.translate('toast.dishAdded', { dish });
    if (pantryItems.length === 0) {
      return added;
    }
    const pantry = this.transloco.translate('toast.pantryHint', {
      names: joinNames(pantryItems, this.transloco.translate('members.and')),
    });
    return `${added} ${pantry}`;
  }

  /** "Milch hinzugefügt" for one item, "Milch, Eier und Brot hinzugefügt" for several. */
  private describeAdding(results: AddResult[]): string {
    if (results.length === 1) {
      const [result] = results;
      return this.transloco.translate(TOAST_KEY_BY_OUTCOME[result.outcome], {
        name: result.item.name,
      });
    }
    const namesOf = (items: AddResult[]) =>
      joinNames(
        items.map((result) => result.item.name),
        this.transloco.translate('members.and'),
      );
    const newOnList = results.filter((result) => result.outcome !== 'already-on-list');
    return newOnList.length > 0
      ? this.transloco.translate('toast.addedSeveral', { names: namesOf(newOnList) })
      : this.transloco.translate('toast.allAlreadyOnList', { names: namesOf(results) });
  }

  /** New items appear at the top; scroll there if the list was scrolled down. */
  private showTopOfList(): void {
    this.document.defaultView?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected removeItem(item: ShoppingItem): void {
    this.store.removeItem(item.id);
    this.showToast(this.transloco.translate('toast.deleted', { name: item.name }), true);
  }

  protected startSelecting(): void {
    this.selectedIds.set(new Set());
    this.isSelecting.set(true);
  }

  protected stopSelecting(): void {
    this.isSelecting.set(false);
    this.selectedIds.set(new Set());
  }

  protected toggleSelection(itemId: string): void {
    this.setSelected(itemId, !this.selectedIds().has(itemId));
  }

  protected applyDragSelection({ itemId, selected }: DragSelectChange): void {
    this.setSelected(itemId, selected);
  }

  protected checkOffSelected(): void {
    const count = this.selectedIds().size;
    this.store.checkOffItems(this.selectedIds());
    this.stopSelecting();
    this.showToast(this.transloco.translate('selection.checkedOff', { count }), true);
  }

  protected deleteSelected(): void {
    const count = this.selectedIds().size;
    this.store.removeItems(this.selectedIds());
    this.stopSelecting();
    this.showToast(this.transloco.translate('selection.deleted', { count }), true);
  }

  protected clearDone(): void {
    const count = this.store.clearDone();
    this.showToast(this.transloco.translate('selection.doneCleared', { count }), true);
  }

  protected undo(): void {
    this.store.undoLastChange();
    this.hideToast();
  }

  private setSelected(itemId: string, selected: boolean): void {
    this.selectedIds.update((ids) => {
      const next = new Set(ids);
      if (selected) {
        next.add(itemId);
      } else {
        next.delete(itemId);
      }
      return next;
    });
  }

  private showToast(message: string, canUndo: boolean): void {
    clearTimeout(this.toastTimer);
    this.toast.set({ message, canUndo });
    this.toastTimer = setTimeout(() => this.hideToast(), TOAST_DURATION_MS);
  }

  private hideToast(): void {
    clearTimeout(this.toastTimer);
    this.toast.set(null);
  }
}
