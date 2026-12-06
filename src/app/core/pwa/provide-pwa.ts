import { inject, isDevMode, provideAppInitializer } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { AppUpdates } from './app-updates';

/**
 * Makes the app installable and usable offline (service worker, production builds only)
 * and keeps it up to date, see AppUpdates.
 */
export function providePwa() {
  return [
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideAppInitializer(() => inject(AppUpdates).start()),
  ];
}
