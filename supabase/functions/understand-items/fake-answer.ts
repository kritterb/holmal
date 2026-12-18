import type { Prompt } from '../_shared/ai/index.ts';

/** The fake provider's answer (AI_PROVIDER=fake): a simple split, and a fixed recipe for "Zutaten für …". */
export function fakeItemsAnswer(prompt: Prompt): unknown {
  const text = prompt.user.match(/Text: """([\s\S]*)"""/)?.[1] ?? '';
  const dish = text.match(/zutaten für (.+)/i)?.[1]?.trim();
  if (dish) {
    return { items: ['Nudeln', 'Passierte Tomaten', 'Zwiebeln', 'Käse'], pantryItems: ['Salz', 'Olivenöl'], dish };
  }
  return { items: text.split(/\s*(?:,|\sund\s)\s*/i).filter(Boolean), pantryItems: [], dish: null };
}
