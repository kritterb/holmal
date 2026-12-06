import { splitIngredients } from './pantry-staples';

describe('splitIngredients', () => {
  it('splits on commas, new lines and "und"', () => {
    expect(splitIngredients('Nudeln, Tomaten\nZwiebeln und Knoblauch').shopping).toEqual([
      'Nudeln',
      'Tomaten',
      'Zwiebeln',
      'Knoblauch',
    ]);
  });

  it('separates pantry staples', () => {
    expect(splitIngredients('Reis, salz, Olivenöl, Paprika')).toEqual({
      shopping: ['Reis', 'Paprika'],
      pantry: ['Salz', 'Olivenöl'],
    });
  });

  it('ignores empty parts and duplicates', () => {
    expect(splitIngredients(' , Reis,, reis ,').shopping).toEqual(['Reis']);
  });
});
