// alexa: the backend of the Holmal Alexa skill (custom skill, development mode).
//
//   "Alexa, sag hol mal Milch und Eier"
//     Echo ──► Alexa cloud ──POST request envelope──► here
//       1. check that the request comes from our skill and is fresh (skill.ts)
//       2. hand the spoken text to add_items_by_voice() with the household's Holmal key
//       3. return the sentence from the database for Alexa to read out
//
// Alexa cannot log in, so this function is deployed without JWT verification
// (see supabase/config.jsonc). Instead it needs two secrets:
//   ALEXA_SKILL_ID      the skill's ID from the Alexa developer console (amzn1.ask.skill.…)
//   HOLMAL_ALEXA_TOKEN  a holmal_… key created in the app (menu → "Mit Alexa hinzufügen")
// Items are added to the list of the person who created that key.
// Setup guide: alexa/README.md

import '@supabase/functions-js/edge-runtime.d.ts';
import {
  type AddItems,
  type AlexaRequestEnvelope,
  checkRequest,
  handleRequest,
  InvalidTokenError,
} from './skill.ts';

export default {
  async fetch(req: Request): Promise<Response> {
    if (req.method !== 'POST') {
      return new Response('Method not allowed', { status: 405 });
    }

    const skillId = Deno.env.get('ALEXA_SKILL_ID');
    const holmalToken = Deno.env.get('HOLMAL_ALEXA_TOKEN');
    if (!skillId || !holmalToken) {
      console.error('ALEXA_SKILL_ID or HOLMAL_ALEXA_TOKEN is not set');
      return new Response('Not configured', { status: 500 });
    }

    const envelope = (await req.json().catch(() => null)) as AlexaRequestEnvelope | null;
    if (!envelope?.request?.type) {
      return new Response('Bad request', { status: 400 });
    }

    const check = checkRequest(envelope, skillId);
    if (!check.ok) {
      console.warn('Rejected Alexa request:', check.reason);
      return new Response('Forbidden', { status: 403 });
    }

    return Response.json(await handleRequest(envelope, addItemsWith(holmalToken)));
  },
};

/** Calls the database function that adds spoken items to the list. */
function addItemsWith(holmalToken: string): AddItems {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const apiKey = publishableKey();

  return async (spokenText, language) => {
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/add_items_by_voice`, {
      method: 'POST',
      headers: { apikey: apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: holmalToken, items: spokenText, language }),
    });

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      // add_items_by_voice raises SQLSTATE 28000 for an unknown or revoked key.
      if (body?.code === '28000') {
        throw new InvalidTokenError();
      }
      throw new Error(`add_items_by_voice failed with ${response.status}: ${JSON.stringify(body)}`);
    }
    return String(body.message);
  };
}

/** The project's public API key, provided by the Edge Functions runtime. */
function publishableKey(): string {
  const keys = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
  if (keys) {
    const parsed = JSON.parse(keys) as Record<string, string>;
    if (parsed['default']) {
      return parsed['default'];
    }
  }
  return Deno.env.get('SUPABASE_ANON_KEY')!;
}
