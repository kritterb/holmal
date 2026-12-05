import { pickLanguage } from './languages';

describe('pickLanguage', () => {
  it('uses the base language of a regional code', () => {
    expect(pickLanguage(['en-US'])).toBe('en');
    expect(pickLanguage(['de-AT'])).toBe('de');
  });

  it('takes the first supported language in order of preference', () => {
    expect(pickLanguage(['fr-FR', 'en-GB', 'de'])).toBe('en');
  });

  it('falls back to German', () => {
    expect(pickLanguage(['fr', 'es'])).toBe('de');
    expect(pickLanguage([])).toBe('de');
  });
});
