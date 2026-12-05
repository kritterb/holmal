import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { Language } from './languages';

/**
 * Translations ship inside the app bundle (as lazy chunks) instead of being
 * fetched over HTTP, so they are always available offline in the PWA.
 */
const TRANSLATION_FILES: Record<Language, () => Promise<{ default: Translation }>> = {
  de: () => import('../../../i18n/de.json'),
  en: () => import('../../../i18n/en.json'),
};

@Injectable()
export class BundledTranslationLoader implements TranslocoLoader {
  async getTranslation(language: string): Promise<Translation> {
    const loadFile = TRANSLATION_FILES[language as Language];
    return (await loadFile()).default;
  }
}
