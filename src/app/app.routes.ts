import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'holmal',
    loadComponent: () =>
      import('./features/shopping/shopping-list-page').then((module) => module.ShoppingListPage),
  },
  { path: '**', redirectTo: '' },
];
