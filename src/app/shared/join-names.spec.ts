import { joinNames } from './join-names';

describe('joinNames', () => {
  it('handles no, one and two names', () => {
    expect(joinNames([], 'und')).toBe('');
    expect(joinNames(['Anna'], 'und')).toBe('Anna');
    expect(joinNames(['Anna', 'Tim'], 'und')).toBe('Anna und Tim');
  });

  it('separates more names with commas', () => {
    expect(joinNames(['Anna', 'Tim', 'Lea'], 'and')).toBe('Anna, Tim and Lea');
  });
});
