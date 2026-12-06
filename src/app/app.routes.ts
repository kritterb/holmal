import { Routes } from '@angular/router';
import { requireLoggedOut, requireLogin } from './core/auth/auth-guards';
import { requireHousehold, requireNoHousehold } from './features/household/household-guards';

export const routes: Routes = [
  {
    path: 'login',
    title: 'holmal',
    canActivate: [requireLoggedOut],
    loadComponent: () => import('./features/auth/login-page').then((module) => module.LoginPage),
  },
  {
    // Everything below needs a login. Parent guards finish before child guards start,
    // so the household is only looked up for logged-in users.
    path: '',
    canActivate: [requireLogin],
    children: [
      {
        // The main pages share the bottom tab bar.
        path: '',
        canActivate: [requireHousehold],
        loadComponent: () =>
          import('./core/layout/main-layout').then((module) => module.MainLayout),
        children: [
          {
            path: '',
            title: 'holmal',
            loadComponent: () =>
              import('./features/shopping/shopping-list-page').then(
                (module) => module.ShoppingListPage,
              ),
          },
          {
            path: 'plan',
            title: 'holmal · Wochenplan',
            loadComponent: () =>
              import('./features/meal-plan/meal-plan-page').then((module) => module.MealPlanPage),
          },
        ],
      },
      {
        path: 'alexa',
        title: 'holmal · Alexa',
        canActivate: [requireHousehold],
        loadComponent: () =>
          import('./features/voice/voice-assistant-page').then(
            (module) => module.VoiceAssistantPage,
          ),
      },
      {
        path: 'setup',
        title: 'holmal',
        canActivate: [requireNoHousehold],
        loadComponent: () =>
          import('./features/household/setup-page').then((module) => module.SetupPage),
      },
    ],
  },
  {
    path: 'error',
    title: 'holmal',
    loadComponent: () =>
      import('./features/errors/load-error-page').then((module) => module.LoadErrorPage),
  },
  { path: '**', redirectTo: '' },
];
