import { inject, Injectable } from '@angular/core';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import {
  ItemUnderstandingRepository,
  UnderstandRequest,
  UnderstoodItems,
} from './item-understanding-repository';

/** Calls the understand-items Edge Function (supabase/functions/understand-items). */
@Injectable()
export class SupabaseItemUnderstandingRepository extends ItemUnderstandingRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  async understand(request: UnderstandRequest): Promise<UnderstoodItems> {
    const { data, error } = await this.supabase.functions.invoke<UnderstoodItems>(
      'understand-items',
      { body: request },
    );
    if (error || !data) {
      throw error ?? new Error('understand-items returned nothing');
    }
    return data;
  }
}
