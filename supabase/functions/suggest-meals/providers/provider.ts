import { Prompt } from '../prompt.ts';

/**
 * One AI provider. It only turns a prompt into a JSON object; checking that
 * object happens in suggestions.ts, the same way for every provider.
 * To add a provider: implement this interface and register it in providers/index.ts.
 */
export interface MealSuggestionProvider {
  suggest(prompt: Prompt): Promise<unknown>;
}

export class ProviderError extends Error {}
