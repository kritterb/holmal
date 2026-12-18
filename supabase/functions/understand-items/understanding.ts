import { z } from 'zod';
import { isPantryStaple } from '../_shared/pantry.ts';

/** The JSON shape every AI provider must return. */
const AiAnswer = z.object({
  items: z.array(z.string().trim().min(1).max(80)).max(40),
  pantryItems: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  dish: z.string().trim().max(80).nullish(),
});

export interface UnderstoodItems {
  items: string[];
  /** Staples a dish needs that are usually at home; shown as a hint, not added. */
  pantryItems: string[];
  /** The dish whose ingredients were listed, e.g. "Lasagne"; null for a plain list. */
  dish: string | null;
}

export class InvalidAnswerError extends Error {}

/**
 * Checks what the AI returned and tidies it up: capitalized names, no duplicates.
 * For a dish, staples move to the pantry even if the AI listed them as items;
 * in a plain list they stay, because someone asked for them.
 */
export function parseAnswer(raw: unknown): UnderstoodItems {
  const parsed = AiAnswer.safeParse(raw);
  if (!parsed.success) {
    throw new InvalidAnswerError(parsed.error.message);
  }
  const dish = parsed.data.dish || null;
  const items = unique(parsed.data.items.map(capitalize));
  const pantryItems = unique(parsed.data.pantryItems.map(capitalize));

  if (!dish) {
    return { items, pantryItems: [], dish };
  }
  return {
    items: items.filter((name) => !isPantryStaple(name)),
    pantryItems: unique([...pantryItems, ...items.filter(isPantryStaple)]),
    dish,
  };
}

function capitalize(name: string): string {
  const cleaned = name.trim().replace(/\s+/g, ' ');
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function unique(names: string[]): string[] {
  return names.filter(
    (name, index) => names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === index,
  );
}
