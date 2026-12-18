import { FakeProvider } from './fake.ts';
import { MistralProvider } from './mistral.ts';
import { AiProvider, Prompt } from './provider.ts';

export type { AiProvider, Prompt } from './provider.ts';
export { ProviderError } from './provider.ts';

/**
 * Picks the provider from the Edge Function secrets, so switching needs no code change:
 *   AI_PROVIDER  mistral (default) | fake
 *   AI_MODEL     e.g. mistral-small-latest
 *   AI_API_KEY   the provider's API key
 * `fakeAnswer` is what the fake provider returns, so each function can be tested for free.
 */
export function createProvider(fakeAnswer: (prompt: Prompt) => unknown): AiProvider {
  const provider = Deno.env.get('AI_PROVIDER') ?? 'mistral';
  const model = Deno.env.get('AI_MODEL');
  const apiKey = Deno.env.get('AI_API_KEY') ?? '';

  switch (provider) {
    case 'mistral':
      return new MistralProvider(apiKey, model ?? 'mistral-small-latest');
    case 'fake':
      return new FakeProvider(fakeAnswer);
    default:
      throw new Error(`Unknown AI_PROVIDER "${provider}"`);
  }
}
