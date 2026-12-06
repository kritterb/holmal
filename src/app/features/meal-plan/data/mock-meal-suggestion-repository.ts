import { inject, Injectable } from '@angular/core';
import { splitIngredients } from '../pantry-staples';
import { MealRepository } from './meal-repository';
import {
  MealSuggestionRepository,
  SuggestOutcome,
  SuggestRequest,
} from './meal-suggestion-repository';

const DEMO_MEALS = [
  {
    title: 'Linsencurry',
    description: 'Cremiges Curry mit roten Linsen und Kokosmilch.',
    ingredients: 'Rote Linsen, Kokosmilch, Zwiebeln, Ingwer, Currypulver, Salz',
  },
  {
    title: 'Ofengemüse mit Feta',
    description: 'Buntes Gemüse aus dem Ofen.',
    ingredients: 'Paprika, Zucchini, Kartoffeln, Feta, Olivenöl',
  },
  {
    title: 'Spaghetti mit Tomatensoße',
    description: 'Der Klassiker, schnell und beliebt.',
    ingredients: 'Spaghetti, Passierte Tomaten, Zwiebeln, Parmesan, Oregano',
  },
  {
    title: 'Gemüsepfanne mit Reis',
    description: 'Knackiges Gemüse mit Sojasauce.',
    ingredients: 'Reis, Brokkoli, Möhren, Paprika, Sojasauce',
  },
  {
    title: 'Kartoffelsuppe',
    description: 'Wärmende Suppe mit Lauch.',
    ingredients: 'Kartoffeln, Lauch, Möhren, Sahne, Gemüsebrühe',
  },
  {
    title: 'Pfannkuchen mit Apfelmus',
    description: 'Kinder lieben sie.',
    ingredients: 'Milch, Eier, Apfelmus, Mehl, Zucker',
  },
  {
    title: 'Chili sin Carne',
    description: 'Würzig mit Bohnen und Mais.',
    ingredients: 'Kidneybohnen, Mais, Passierte Tomaten, Zwiebeln, Paprikapulver',
  },
];

const THINKING_TIME_MS = 700;

/** Mock mode: "suggests" random demo meals, without any AI or costs. */
@Injectable()
export class MockMealSuggestionRepository extends MealSuggestionRepository {
  private readonly mealRepository = inject(MealRepository);

  async suggest(request: SuggestRequest): Promise<SuggestOutcome> {
    await new Promise((resolve) => setTimeout(resolve, THINKING_TIME_MS));

    const candidates = DEMO_MEALS.filter((meal) => !request.avoidTitles.includes(meal.title)).sort(
      () => Math.random() - 0.5,
    );
    for (const [index, date] of request.dates.entries()) {
      const demo = candidates[index % candidates.length];
      const { shopping, pantry } = splitIngredients(demo.ingredients);
      await this.mealRepository.saveMeal(request.householdId, {
        date,
        title: demo.title,
        description: demo.description,
        ingredients: shopping,
        pantryItems: pantry,
        source: 'ai',
      });
    }
    return 'planned';
  }
}
