import type { Prompt } from '../_shared/ai/index.ts';
import { PANTRY_STAPLES } from '../_shared/pantry.ts';
import { UnderstandItemsRequest } from './request.ts';

/** The instructions for the AI: turn free speech into shopping list entries. */
export function buildPrompt(request: UnderstandItemsRequest): Prompt {
  const inGerman = request.language === 'de';

  const rules = [
    'Der Text wurde für eine Einkaufsliste gesprochen oder getippt. Mach daraus einzelne Einträge.',
    'Ein Eintrag pro Artikel, so wie man ihn auf einen Einkaufszettel schreibt: "Milch", "2 Gurken", "Kaffeefilter".',
    'Genannte Mengen bleiben vorne stehen ("zwei Gurken" → "2 Gurken"). Erfinde keine Mengen.',
    'Korrigiere offensichtliche Erkennungsfehler und Getrenntschreibung ("Kaffee Filter" → "Kaffeefilter").',
    'Lass Füllwörter weg ("ähm", "ach ja", "wir brauchen noch").',
    'Lass weg, was laut Text nicht gebraucht wird ("Eier haben wir noch" → keine Eier).',
    'Feste Begriffe bleiben ein Eintrag ("Salz und Pfeffer" ist zwei Artikel, "Chili con Carne-Gewürz" ist einer).',
    'Wird ein Gericht genannt ("Zutaten für Lasagne", "mach mal Lasagne", "wir kochen Chili"), liste seine Zutaten ' +
      'für 4 Personen ohne Mengen auf und setze "dish" auf den Namen des Gerichts. Sonst ist "dish" null.',
    `Grundzutaten, die man meist im Haus hat, gehören in "pantryItems", nicht in "items": ${PANTRY_STAPLES.join(', ')}. ` +
      'Das gilt nur für Zutaten eines Gerichts; wird ein solcher Artikel ausdrücklich genannt, gehört er in "items".',
    inGerman ? 'Antworte auf Deutsch.' : 'Answer in English.',
  ];

  return {
    system:
      'Du hilfst beim Schreiben einer Einkaufsliste. Du antwortest ausschließlich mit gültigem JSON ' +
      'im Format {"items": string[], "pantryItems": string[], "dish": string | null}.',
    user: `${rules.map((rule) => `- ${rule}`).join('\n')}\n\nText: """${request.text}"""`,
    temperature: 0.1, // the same input should give the same list
  };
}
