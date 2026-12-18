import type { Prompt } from '../_shared/ai/index.ts';

const FAKE_MEALS = [
  { title: 'Linsencurry', description: 'Cremiges Curry mit roten Linsen und Kokosmilch.', ingredients: ['Rote Linsen', 'Kokosmilch', 'Zwiebeln', 'Ingwer'], pantryItems: ['Currypulver', 'Salz'] },
  { title: 'Ofengemüse mit Feta', description: 'Buntes Gemüse aus dem Ofen mit Feta.', ingredients: ['Paprika', 'Zucchini', 'Kartoffeln', 'Feta'], pantryItems: ['Olivenöl', 'Salz'] },
  { title: 'Spaghetti mit Tomatensoße', description: 'Der Klassiker, schnell und beliebt.', ingredients: ['Spaghetti', 'Passierte Tomaten', 'Zwiebeln', 'Parmesan'], pantryItems: ['Olivenöl', 'Oregano'] },
  { title: 'Gemüsepfanne mit Reis', description: 'Knackiges Gemüse mit Sojasauce.', ingredients: ['Reis', 'Brokkoli', 'Möhren', 'Paprika'], pantryItems: ['Sojasauce', 'Öl'] },
  { title: 'Kartoffelsuppe', description: 'Wärmende Suppe mit Lauch und Möhren.', ingredients: ['Kartoffeln', 'Lauch', 'Möhren', 'Sahne'], pantryItems: ['Gemüsebrühe', 'Muskat'] },
  { title: 'Pfannkuchen', description: 'Süß oder herzhaft, Kinder lieben sie.', ingredients: ['Milch', 'Eier', 'Äpfel'], pantryItems: ['Mehl', 'Zucker'] },
  { title: 'Chili sin Carne', description: 'Würziges Chili mit Bohnen und Mais.', ingredients: ['Kidneybohnen', 'Mais', 'Passierte Tomaten', 'Zwiebeln'], pantryItems: ['Paprikapulver', 'Salz'] },
];

/** The fake provider's answer (AI_PROVIDER=fake): random meals from a fixed list. */
export function fakeMealAnswer(prompt: Prompt): unknown {
  const count = Number(prompt.user.match(/genau (\d+)/)?.[1] ?? 1);
  const shuffled = [...FAKE_MEALS].sort(() => Math.random() - 0.5);
  return { meals: shuffled.slice(0, count) };
}
