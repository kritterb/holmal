import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { DOCUMENT, inject, isDevMode, provideAppInitializer } from '@angular/core';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { BundledTranslationLoader } from './bundled-translation-loader';
import { DEFAULT_LANGUAGE, pickLanguage, SUPPORTED_LANGUAGES } from './languages';

/**
 * Sets up translations. The language follows the browser/phone settings;
 * translations are loaded before the app starts, so texts never flicker.
 */
export function provideI18n() {
  // German date and number formats for Angular pipes (English is built in).
  registerLocaleData(localeDe);

  return [
    provideTransloco({
      config: {
        availableLangs: [...SUPPORTED_LANGUAGES],
        defaultLang: DEFAULT_LANGUAGE,
        fallbackLang: DEFAULT_LANGUAGE,
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: BundledTranslationLoader,
    }),
    provideAppInitializer(() => {
      const transloco = inject(TranslocoService);
      const language = pickLanguage(navigator.languages);

      transloco.setActiveLang(language);
      inject(DOCUMENT).documentElement.lang = language;
      return firstValueFrom(transloco.load(language));
    }),
  ];
}
