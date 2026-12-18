import { assertEquals, assertThrows } from 'jsr:@std/assert@1';
import { InvalidAnswerError, parseAnswer } from './understanding.ts';

Deno.test('tidies up a plain list and keeps staples someone asked for', () => {
  const result = parseAnswer({ items: ['milch', '2 Gurken', 'Milch', 'Salz'], pantryItems: [], dish: null });
  assertEquals(result, { items: ['Milch', '2 Gurken', 'Salz'], pantryItems: [], dish: null });
});

Deno.test('moves staples of a dish to the pantry', () => {
  const result = parseAnswer({
    items: ['Lasagneplatten', 'Hackfleisch', 'Olivenöl'],
    pantryItems: ['Salz'],
    dish: 'Lasagne',
  });
  assertEquals(result, {
    items: ['Lasagneplatten', 'Hackfleisch'],
    pantryItems: ['Salz', 'Olivenöl'],
    dish: 'Lasagne',
  });
});

Deno.test('accepts a missing pantry and dish', () => {
  assertEquals(parseAnswer({ items: ['Brot'] }), { items: ['Brot'], pantryItems: [], dish: null });
});

Deno.test('rejects an answer without items', () => {
  assertThrows(() => parseAnswer({ list: ['Brot'] }), InvalidAnswerError);
});
