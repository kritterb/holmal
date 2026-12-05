import { InjectionToken } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseConfig } from '../../../environments/environment.model';
import { Database } from './database.types';

export type HolmalSupabaseClient = SupabaseClient<Database>;

export const SUPABASE_CLIENT = new InjectionToken<HolmalSupabaseClient>('SUPABASE_CLIENT');

export function createSupabaseClient(config: SupabaseConfig): HolmalSupabaseClient {
  return createClient<Database>(config.url, config.publishableKey);
}
