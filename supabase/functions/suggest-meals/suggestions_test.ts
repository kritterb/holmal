import { assertEquals, assertThrows } from 'jsr:@std/assert@1';
import { buildPrompt } from './prompt.ts';
import { SuggestMealsRequest } from './request.ts';
import { InvalidSuggestionsError, parseSuggestions } from './suggestions.ts';

Deno.test('moves staples to the pantry and tidies names', () => {
  const [meal] = parseSuggestions(
    {
      meals: [
        {
          title: 'Linsencurry',
          description: 'Lecker.',
          ingredients: ['rote linsen', 'Kokosmilch', 'Salz', 'Kokosmilch'],
          pantryItems: ['olivenöl'],
        },
      ],
    },
    1,
  );

  assertEquals(meal.ingredients, ['Rote linsen', 'Kokosmilch']);
  assertEquals(meal.pantryItems, ['Salz', 'Olivenöl']);
});

Deno.test('rejects answers with too few meals', () => {
  assertThrows(
    () => parseSuggestions({ meals: [{ title: 'A', ingredients: [] }] }, 2),
    InvalidSuggestionsError,
  );
});

Deno.test('rejects answers in the wrong shape', () => {
  assertThrows(() => parseSuggestions({ dishes: [] }, 1), InvalidSuggestionsError);
  assertThrows(() => parseSuggestions('not json', 1), InvalidSuggestionsError);
});

Deno.test('uses only as many meals as days were requested', () => {
  const meals = parseSuggestions(
    { meals: [{ title: 'A', ingredients: [] }, { title: 'B', ingredients: [] }] },
    1,
  );
  assertEquals(meals.map((meal) => meal.title), ['A']);
});

Deno.test('the prompt contains the preferences and meals to avoid', () => {
  const request = SuggestMealsRequest.parse({
    householdId: '00000000-0000-4000-8000-000000000000',
    dates: ['2026-12-07', '2026-12-08'],
    preferences: { diet: 'vegan', quick: true, wishes: 'keine Pilze' },
    avoidTitles: ['Linsencurry'],
  });

  const prompt = buildPrompt(request, ['Pfannkuchen']);

  for (const expected of ['genau 2', 'vegan', '30 Minuten', 'keine Pilze', 'Pfannkuchen', 'Linsencurry']) {
    assertEquals(prompt.user.includes(expected), true, `prompt should mention "${expected}"`);
  }
  assertEquals(prompt.user.includes('vegetarisch (kein Fleisch'), false);
});
