import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { HouseholdStore } from '../household/household-store';
import { ItemUnderstandingRepository } from './data/item-understanding-repository';
import { dishAskedFor, ItemInput } from './item-input';

describe('dishAskedFor', () => {
  it.each([
    ['mach mal Lasagne', 'Lasagne'],
    ['Zutaten für Pfannkuchen', 'Pfannkuchen'],
    ['wir kochen chili con carne.', 'Chili con carne'],
    ['Mache heute Linsencurry', 'Linsencurry'],
  ])('finds the dish in "%s"', (text, dish) => {
    expect(dishAskedFor(text)).toBe(dish);
  });

  it.each(['Milch, Eier und Brot', 'Salz und Pfeffer', 'Machete'])(
    'finds no dish in "%s"',
    (text) => {
      expect(dishAskedFor(text)).toBeNull();
    },
  );
});

describe('ItemInput', () => {
  let askedAi: string[];
  let aiWorks: boolean;

  function createItemInput(): ItemInput {
    askedAi = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ItemUnderstandingRepository,
          useValue: {
            understand: async ({ text }: { text: string }) => {
              askedAi.push(text);
              if (!aiWorks) {
                throw new Error('offline');
              }
              return {
                items: ['Lasagneplatten', 'Hackfleisch'],
                pantryItems: ['Salz'],
                dish: 'Lasagne',
              };
            },
          },
        },
        { provide: HouseholdStore, useValue: { household: signal({ id: 'household-1' }) } },
        { provide: TranslocoService, useValue: { getActiveLang: () => 'de' } },
      ],
    });
    return TestBed.inject(ItemInput);
  }

  beforeEach(() => (aiWorks = true));

  it('splits typed lists without asking the AI', async () => {
    const result = await createItemInput().read('Milch, Eier', 'typed');

    expect(result).toEqual({ names: ['Milch', 'Eier'], dish: null, pantryItems: [] });
    expect(askedAi).toEqual([]);
  });

  it('asks the AI for a typed dish', async () => {
    const result = await createItemInput().read('mach mal Lasagne', 'typed');

    expect(result).toEqual({
      names: ['Lasagneplatten', 'Hackfleisch'],
      dish: 'Lasagne',
      pantryItems: ['Salz'],
    });
  });

  it('falls back to the simple split for speech when the AI fails', async () => {
    aiWorks = false;
    const result = await createItemInput().read('Milch und Eier', 'spoken');

    expect(askedAi).toEqual(['Milch und Eier']);
    expect(result?.names).toEqual(['Milch', 'Eier']);
  });

  it('gives up on a dish when the AI fails', async () => {
    aiWorks = false;
    expect(await createItemInput().read('mach mal Lasagne', 'typed')).toBeNull();
  });
});
