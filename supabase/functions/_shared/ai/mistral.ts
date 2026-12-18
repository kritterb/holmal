import { AiProvider, Prompt, ProviderError } from './provider.ts';

const MISTRAL_CHAT_URL = 'https://api.mistral.ai/v1/chat/completions';
const TIMEOUT_MS = 30_000;

/** Mistral AI (EU). Uses JSON mode, so the answer is always a JSON object. */
export class MistralProvider implements AiProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async complete(prompt: Prompt): Promise<unknown> {
    const response = await fetch(MISTRAL_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
        response_format: { type: 'json_object' },
        temperature: prompt.temperature,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new ProviderError(`Mistral answered ${response.status}: ${await response.text()}`);
    }
    const body = await response.json();
    const content = body?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') {
      throw new ProviderError('Mistral returned no message content');
    }
    return JSON.parse(content);
  }
}
