// understand-items: turns free speech or "Zutaten für Lasagne" into shopping list entries.
//
//   app ──POST {householdId, text, language}──► here
//        1. check the request and the household's daily AI limit
//        2. ask the configured AI provider (see ../_shared/ai/index.ts)
//        3. check and tidy the answer (understanding.ts)
//        ◄── {items, pantryItems, dish}
//
// It only reads; the app puts the items on the list itself, so they appear
// instantly and one "Rückgängig" removes them all. Runs as the logged-in user.

import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';
import { createProvider } from '../_shared/ai/index.ts';
import { fakeItemsAnswer } from './fake-answer.ts';
import { buildPrompt } from './prompt.ts';
import { UnderstandItemsRequest } from './request.ts';
import { InvalidAnswerError, parseAnswer } from './understanding.ts';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') {
      return errorResponse(405, 'method-not-allowed');
    }

    const parsedRequest = UnderstandItemsRequest.safeParse(await req.json().catch(() => null));
    if (!parsedRequest.success) {
      return errorResponse(400, 'invalid-request', parsedRequest.error.message);
    }
    const request = parsedRequest.data;

    const { data: isAllowed, error: limitError } = await ctx.supabase.rpc('register_ai_request', {
      target_household_id: request.householdId,
    });
    if (limitError) {
      return errorResponse(403, 'not-a-member');
    }
    if (!isAllowed) {
      return errorResponse(429, 'daily-limit-reached');
    }

    try {
      const answer = await createProvider(fakeItemsAnswer).complete(buildPrompt(request));
      return Response.json(parseAnswer(answer));
    } catch (error) {
      console.error('Understanding items failed', error);
      const code = error instanceof InvalidAnswerError ? 'invalid-ai-answer' : 'ai-unavailable';
      return errorResponse(502, code);
    }
  }),
};

function errorResponse(status: number, code: string, details?: string): Response {
  return Response.json({ error: code, details }, { status });
}
