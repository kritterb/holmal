import { AiProvider, Prompt } from './provider.ts';

/** For testing without costs (AI_PROVIDER=fake): each function supplies its own fake answer. */
export class FakeProvider implements AiProvider {
  constructor(private readonly answer: (prompt: Prompt) => unknown) {}

  async complete(prompt: Prompt): Promise<unknown> {
    return this.answer(prompt);
  }
}
