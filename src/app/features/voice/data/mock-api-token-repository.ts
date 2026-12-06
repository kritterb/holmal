import { Injectable } from '@angular/core';
import { ApiToken } from '../api-token';
import { ApiTokenRepository } from './api-token-repository';

/** Mock mode: tokens only live in memory; the endpoint is a placeholder. */
@Injectable()
export class MockApiTokenRepository extends ApiTokenRepository {
  private tokens: ApiToken[] = [];

  readonly alexaEndpoint = 'https://example.supabase.co/functions/v1/alexa';

  async loadMyTokens(): Promise<ApiToken[]> {
    return [...this.tokens];
  }

  async createToken(label: string): Promise<string> {
    const token = `holmal_demo${crypto.randomUUID().replaceAll('-', '')}`;
    this.tokens = [
      {
        id: crypto.randomUUID(),
        label,
        hint: token.slice(0, 14),
        createdAt: new Date(),
        lastUsedAt: null,
      },
      ...this.tokens,
    ];
    return token;
  }

  async revokeToken(tokenId: string): Promise<void> {
    this.tokens = this.tokens.filter((token) => token.id !== tokenId);
  }
}
