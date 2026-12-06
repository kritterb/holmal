import { ApiToken } from '../api-token';

export abstract class ApiTokenRepository {
  /** Where the Alexa skill sends its requests (the `alexa` Edge Function). */
  abstract readonly alexaEndpoint: string;

  /** The current user's tokens, newest first. */
  abstract loadMyTokens(): Promise<ApiToken[]>;

  /** Returns the new token in plain text; it can't be retrieved again later. */
  abstract createToken(label: string): Promise<string>;

  abstract revokeToken(tokenId: string): Promise<void>;
}
