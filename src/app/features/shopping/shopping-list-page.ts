import { Component, computed, inject, signal } from '@angular/core';
import { AddItemBar } from './components/add-item-bar';
import { DoneSection } from './components/done-section';
import { ItemRow } from './components/item-row';
import { UndoToast } from './components/undo-toast';
import { ShoppingItem } from './shopping-item';
import { AddResult, ShoppingListStore } from './shopping-list-store';

interface Toast {
  message: string;
  canUndo: boolean;
}

const TOAST_DURATION_MS = 4000;

/**
 * The one screen of the MVP: adding, checking off and editing all happen here.
 * Open items on top, checked-off items below in "Erledigt".
 */
@Component({
  selector: 'app-shopping-list-page',
  imports: [AddItemBar, DoneSection, ItemRow, UndoToast],
  templateUrl: './shopping-list-page.html',
})
export class ShoppingListPage {
  protected readonly store = inject(ShoppingListStore);

  protected readonly newItemText = signal('');
  protected readonly suggestions = computed(() => this.store.suggestionsFor(this.newItemText()));
  protected readonly toast = signal<Toast | null>(null);

  private toastTimer?: ReturnType<typeof setTimeout>;

  protected addItem(text: string): void {
    const result = this.store.addItem(text);
    if (result) {
      this.showToast(this.messageFor(result), result.outcome !== 'already-on-list');
    }
  }

  protected removeItem(item: ShoppingItem): void {
    this.store.removeItem(item.id);
    this.showToast(`${item.name} gelöscht`, true);
  }

  protected undo(): void {
    this.store.undoLastChange();
    this.hideToast();
  }

  private messageFor({ outcome, item }: AddResult): string {
    switch (outcome) {
      case 'added':
        return `${item.name} hinzugefügt`;
      case 'put-back':
        return `${item.name} wieder auf der Liste`;
      case 'already-on-list':
        return `${item.name} steht schon drauf`;
    }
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
