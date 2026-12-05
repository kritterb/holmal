export const SUPPORTED_LANGUAGES = ['de', 'en'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: Language = 'de';

/**
 * Picks the first supported language from the browser's preferences,
 * e.g. ["en-US", "de"] → "en". Falls back to German.
 */
export function pickLanguage(preferredLanguages: readonly string[]): Language {
  for (const preferred of preferredLanguages) {
    const baseLanguage = preferred.toLowerCase().split('-')[0];
    const match = SUPPORTED_LANGUAGES.find((language) => language === baseLanguage);
    if (match) {
      return match;
    }
  }
  return DEFAULT_LANGUAGE;
}
