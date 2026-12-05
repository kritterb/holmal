import { Provider } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { LocalShoppingRepository } from './local-shopping-repository';
import { ShoppingRepository } from './shopping-repository';

/** Picks the data source for the shopping list based on the build environment. */
export function provideShoppingData(): Provider[] {
  if (environment.dataSource === 'supabase') {
    throw new Error('Supabase is not connected yet. Run "npm run start:mock".');
  }
  return [{ provide: ShoppingRepository, useClass: LocalShoppingRepository }];
}
