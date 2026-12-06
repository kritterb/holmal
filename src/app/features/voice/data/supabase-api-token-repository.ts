import { inject, Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import { ApiToken, VoiceEndpoint } from '../api-token';
import { ApiTokenRepository } from './api-token-repository';

@Injectable()
export class SupabaseApiTokenRepository extends ApiTokenRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  readonly endpoint: VoiceEndpoint = {
    url: `${environment.supabase?.url}/rest/v1/rpc/add_items_by_voice`,
    apiKey: environment.supabase?.publishableKey ?? '',
  };

  async loadMyTokens(): Promise<ApiToken[]> {
    const { data, error } = await this.supabase
      .from('api_tokens')
      .select('id, label, token_hint, created_at, last_used_at')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }
    return data.map((row) => ({
      id: row.id,
      label: row.label,
      hint: row.token_hint,
      createdAt: new Date(row.created_at),
      lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : null,
    }));
  }

  async createToken(label: string): Promise<string> {
    const { data, error } = await this.supabase.rpc('create_api_token', { label });
    if (error) {
      throw error;
    }
    return data;
  }

  async revokeToken(tokenId: string): Promise<void> {
    const { error } = await this.supabase.from('api_tokens').delete().eq('id', tokenId);
    if (error) {
      throw error;
    }
  }
}
