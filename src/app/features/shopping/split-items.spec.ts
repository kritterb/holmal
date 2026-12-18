import { splitSpokenItems, splitTypedItems } from './split-items';

describe('splitSpokenItems', () => {
  it('splits at commas and "und"', () => {
    expect(splitSpokenItems('Milch, Eier und Brot')).toEqual(['Milch', 'Eier', 'Brot']);
  });

  it('splits at "und" without any comma', () => {
    expect(splitSpokenItems('Milch und Eier')).toEqual(['Milch', 'Eier']);
  });

  it('drops the full stop at the end and repeated names', () => {
    expect(splitSpokenItems('milch, Eier und Milch.')).toEqual(['milch', 'Eier']);
  });

  it('keeps words that only contain "und"', () => {
    expect(splitSpokenItems('Hundefutter und Mundwasser')).toEqual(['Hundefutter', 'Mundwasser']);
  });

  it('returns nothing for empty input', () => {
    expect(splitSpokenItems(' . ')).toEqual([]);
  });
});

describe('splitTypedItems', () => {
  it('splits a list with commas', () => {
    expect(splitTypedItems('Milch, Eier und Brot')).toEqual(['Milch', 'Eier', 'Brot']);
  });

  it('keeps "Salz und Pfeffer" as one item', () => {
    expect(splitTypedItems('Salz und Pfeffer')).toEqual(['Salz und Pfeffer']);
  });
});
