import { DOCUMENT, inject, isDevMode, provideAppInitializer } from '@angular/core';
import { provideServiceWorker, SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';

/**
 * Makes the app installable and usable offline (service worker, production builds only).
 * New versions are applied silently the next time the app goes to the background,
 * so nobody gets interrupted while typing.
 */
export function providePwa() {
  return [
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideAppInitializer(() => reloadInBackgroundWhenUpdateIsReady()),
  ];
}

function reloadInBackgroundWhenUpdateIsReady(): void {
  const updates = inject(SwUpdate);
  const document = inject(DOCUMENT);
  if (!updates.isEnabled) {
    return;
  }

  updates.versionUpdates.pipe(filter((event) => event.type === 'VERSION_READY')).subscribe(() => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        document.location.reload();
      }
    });
  });
}
