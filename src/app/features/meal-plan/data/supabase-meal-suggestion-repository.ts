import { inject, Injectable } from '@angular/core';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import {
  MealSuggestionRepository,
  SuggestOutcome,
  SuggestRequest,
} from './meal-suggestion-repository';

/** Calls the suggest-meals Edge Function (supabase/functions/suggest-meals). */
@Injectable()
export class SupabaseMealSuggestionRepository extends MealSuggestionRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  async suggest(request: SuggestRequest): Promise<SuggestOutcome> {
    const { error } = await this.supabase.functions.invoke('suggest-meals', { body: request });
    if (!error) {
      return 'planned';
    }
    if (error instanceof FunctionsHttpError) {
      const { error: code } = (await error.context.json().catch(() => ({}))) as { error?: string };
      if (code === 'daily-limit-reached') {
        return 'daily-limit-reached';
      }
      if (code === 'ai-unavailable' || code === 'invalid-ai-answer') {
        return 'ai-unavailable';
      }
    }
    return 'failed';
  }
}
