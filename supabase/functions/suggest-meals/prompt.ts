import type { Prompt } from '../_shared/ai/index.ts';
import { PANTRY_STAPLES } from '../_shared/pantry.ts';
import { SuggestMealsRequest } from './request.ts';

/** The instructions for the AI. The same prompt is used for every provider. */
export function buildPrompt(request: SuggestMealsRequest, recentMealTitles: string[]): Prompt {
  const { preferences, dates, language } = request;
  const count = dates.length;
  const inGerman = language === 'de';

  const rules = [
    `Schlage genau ${count} verschiedene Mittagessen vor, eines pro Tag.`,
    'Familientaugliche Alltagsküche, Zutaten aus einem normalen deutschen Supermarkt.',
    preferences.diet === 'vegan' && 'Alle Gerichte sind vegan (keine tierischen Produkte).',
    preferences.diet === 'vegetarian' && 'Alle Gerichte sind vegetarisch (kein Fleisch, kein Fisch).',
    preferences.quick && 'Jedes Gericht ist in höchstens 30 Minuten fertig.',
    preferences.kidFriendly && 'Die Gerichte schmecken auch Kindern (nicht scharf, vertraute Zutaten).',
    preferences.wishes.trim() && `Wünsche der Familie: "${preferences.wishes.trim()}".`,
    recentMealTitles.length > 0 &&
      `Diese Gerichte gab es kürzlich, schlage etwas anderes vor: ${recentMealTitles.join(', ')}.`,
    request.avoidTitles.length > 0 &&
      `Diese Vorschläge wurden gerade abgelehnt, nicht wieder vorschlagen: ${request.avoidTitles.join(', ')}.`,
    'Zutaten ohne Mengenangaben, kurz und so, wie man sie auf einen Einkaufszettel schreibt (z. B. "Zwiebeln", "Rote Linsen", "Kokosmilch").',
    `Grundzutaten, die man meist im Haus hat, gehören in "pantryItems", nicht in "ingredients": ${PANTRY_STAPLES.join(', ')}.`,
    'Die Beschreibung ist ein kurzer, appetitlicher Satz.',
    inGerman ? 'Antworte auf Deutsch.' : 'Answer in English (titles, descriptions and ingredients).',
  ].filter(Boolean);

  return {
    system:
      'Du bist ein Kochassistent für Familien. Du antwortest ausschließlich mit gültigem JSON ' +
      'im Format {"meals": [{"title": string, "description": string, "ingredients": string[], "pantryItems": string[]}]}.',
    user: rules.map((rule) => `- ${rule}`).join('\n'),
    temperature: 0.9, // some variety, so "new suggestion" really brings something new
  };
}
