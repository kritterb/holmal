import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideI18n } from './core/i18n/provide-i18n';
import { providePwa } from './core/pwa/provide-pwa';
import { provideShoppingData } from './features/shopping/data/provide-shopping-data';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideI18n(),
    providePwa(),
    provideShoppingData(),
  ],
};
