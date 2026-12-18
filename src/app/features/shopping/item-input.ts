import { inject, Service, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { HouseholdStore } from '../household/household-store';
import { ItemUnderstandingRepository } from './data/item-understanding-repository';
import { splitSpokenItems, splitTypedItems } from './split-items';

/** Waiting longer than this for the AI feels broken; the simple split takes over. */
const AI_TIMEOUT_MS = 10_000;

const DISH_REQUEST =
  /^\s*(?:die\s+)?(?:zutaten\s+für|mach(?:e|t)?\s+(?:mal|heute)|wir\s+(?:kochen|machen)|ingredients\s+for|let'?s\s+make)\s+(.+)$/i;

/** "mach mal Lasagne" → "Lasagne"; null if the text doesn't ask for a dish. */
export function dishAskedFor(text: string): string | null {
  const dish = text
    .match(DISH_REQUEST)?.[1]
    ?.trim()
    .replace(/[.!?]+$/, '');
  return dish ? dish.charAt(0).toUpperCase() + dish.slice(1) : null;
}

export interface ItemsToAdd {
  names: string[];
  /** "Lasagne" if these are the ingredients of a dish. */
  dish: string | null;
  /** Staples of the dish that are usually at home. */
  pantryItems: string[];
}

/**
 * Decides how an input becomes items:
 * - typed text is split by simple rules (instant, no AI), except "mach mal Lasagne";
 * - spoken text goes to the AI, which drops filler words and understands dishes.
 * If the AI fails, plain lists still work with the rules; a dish can't be done without it.
 */
@Service()
export class ItemInput {
  private readonly repository = inject(ItemUnderstandingRepository);
  private readonly householdStore = inject(HouseholdStore);
  private readonly transloco = inject(TranslocoService);

  /** The AI is working on an input. */
  readonly isUnderstanding = signal(false);

  /** Returns null when the text asked for a dish but the AI couldn't help. */
  async read(text: string, source: 'typed' | 'spoken'): Promise<ItemsToAdd | null> {
    const asksForDish = dishAskedFor(text) !== null;
    const ruleBased = source === 'typed' ? splitTypedItems(text) : splitSpokenItems(text);
    if (source === 'typed' && !asksForDish) {
      return { names: ruleBased, dish: null, pantryItems: [] };
    }

    try {
      const understood = await this.askAi(text);
      return {
        names: understood.items,
        dish: understood.dish,
        pantryItems: understood.pantryItems,
      };
    } catch {
      return asksForDish ? null : { names: ruleBased, dish: null, pantryItems: [] };
    }
  }

  private async askAi(text: string) {
    const householdId = this.householdStore.household()?.id;
    if (!householdId) {
      throw new Error('No household');
    }
    this.isUnderstanding.set(true);
    try {
      return await withTimeout(
        this.repository.understand({ householdId, text, language: this.transloco.getActiveLang() }),
        AI_TIMEOUT_MS,
      );
    } finally {
      this.isUnderstanding.set(false);
    }
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI took too long')), timeoutMs),
    ),
  ]);
}
