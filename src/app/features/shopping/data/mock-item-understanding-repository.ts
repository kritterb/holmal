import { Injectable } from '@angular/core';
import { dishAskedFor } from '../item-input';
import { splitSpokenItems } from '../split-items';
import {
  ItemUnderstandingRepository,
  UnderstandRequest,
  UnderstoodItems,
} from './item-understanding-repository';

const THINKING_TIME_MS = 700;

/** Mock mode: no AI; a fixed recipe for any dish and the normal split otherwise. */
@Injectable()
export class MockItemUnderstandingRepository extends ItemUnderstandingRepository {
  async understand({ text }: UnderstandRequest): Promise<UnderstoodItems> {
    await new Promise((resolve) => setTimeout(resolve, THINKING_TIME_MS));
    const dish = dishAskedFor(text);
    if (dish) {
      return {
        items: ['Nudeln', 'Hackfleisch', 'Passierte Tomaten', 'Zwiebeln', 'Käse'],
        pantryItems: ['Salz', 'Olivenöl'],
        dish,
      };
    }
    return { items: splitSpokenItems(text), pantryItems: [], dish: null };
  }
}
