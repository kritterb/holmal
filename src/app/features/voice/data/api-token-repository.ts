import { ApiToken, VoiceEndpoint } from '../api-token';

export abstract class ApiTokenRepository {
  abstract readonly endpoint: VoiceEndpoint;

  /** The current user's tokens, newest first. */
  abstract loadMyTokens(): Promise<ApiToken[]>;

  /** Returns the new token in plain text; it can't be retrieved again later. */
  abstract createToken(label: string): Promise<string>;

  abstract revokeToken(tokenId: string): Promise<void>;
}
