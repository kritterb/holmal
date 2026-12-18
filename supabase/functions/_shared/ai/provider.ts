/** What we send to an AI: instructions (system) and the actual task (user). */
export interface Prompt {
  system: string;
  user: string;
  /** Low for exact tasks (0.1), higher for variety (0.9). */
  temperature: number;
}

/**
 * One AI provider. It only turns a prompt into a JSON object; checking that
 * object happens in each function (with zod), the same way for every provider.
 * To add a provider: implement this interface and register it in index.ts.
 */
export interface AiProvider {
  complete(prompt: Prompt): Promise<unknown>;
}

export class ProviderError extends Error {}
