import { assertEquals } from 'jsr:@std/assert@1';
import {
  type AddItems,
  type AlexaRequestEnvelope,
  checkRequest,
  handleRequest,
  InvalidTokenError,
  TEXTS,
} from './skill.ts';

const SKILL_ID = 'amzn1.ask.skill.test';
const NOW = new Date('2026-12-06T16:00:00Z');

function envelope(
  request: AlexaRequestEnvelope['request'],
  skillId = SKILL_ID,
): AlexaRequestEnvelope {
  return { context: { System: { application: { applicationId: skillId } } }, request };
}

function addItemsIntent(items?: string): AlexaRequestEnvelope {
  return envelope({
    type: 'IntentRequest',
    locale: 'de-DE',
    timestamp: NOW.toISOString(),
    intent: { name: 'AddItemsIntent', slots: { items: { name: 'items', value: items } } },
  });
}

const neverCalled: AddItems = () => {
  throw new Error('addItems should not be called');
};

Deno.test('accepts fresh requests from our skill', () => {
  const result = checkRequest(addItemsIntent('Milch'), SKILL_ID, NOW);
  assertEquals(result, { ok: true });
});

Deno.test('rejects other skills', () => {
  const request = envelope(
    { type: 'LaunchRequest', timestamp: NOW.toISOString() },
    'amzn1.ask.skill.other',
  );
  assertEquals(checkRequest(request, SKILL_ID, NOW), { ok: false, reason: 'unknown-skill' });
});

Deno.test('rejects old or undated requests', () => {
  const old = envelope({ type: 'LaunchRequest', timestamp: '2026-12-06T15:50:00Z' });
  const undated = envelope({ type: 'LaunchRequest' });
  assertEquals(checkRequest(old, SKILL_ID, NOW), { ok: false, reason: 'stale-request' });
  assertEquals(checkRequest(undated, SKILL_ID, NOW), { ok: false, reason: 'stale-request' });
});

Deno.test('asks what to add when the skill is opened', async () => {
  const response = await handleRequest(envelope({ type: 'LaunchRequest' }), neverCalled);
  assertEquals(response.response.outputSpeech?.text, TEXTS.welcome);
  assertEquals(response.response.shouldEndSession, false);
});

Deno.test('adds the spoken items and reads out the answer', async () => {
  const calls: [string, string][] = [];
  const addItems: AddItems = (text, language) => {
    calls.push([text, language]);
    return Promise.resolve('Milch und Eier stehen jetzt auf der Liste.');
  };

  const response = await handleRequest(addItemsIntent(' Milch und Eier '), addItems);

  assertEquals(calls, [['Milch und Eier', 'de']]);
  assertEquals(response.response.outputSpeech?.text, 'Milch und Eier stehen jetzt auf der Liste.');
  assertEquals(response.response.shouldEndSession, true);
});

Deno.test('asks again when nothing was understood', async () => {
  const response = await handleRequest(addItemsIntent(undefined), neverCalled);
  assertEquals(response.response.outputSpeech?.text, TEXTS.notUnderstood);
  assertEquals(response.response.shouldEndSession, false);
});

Deno.test('explains a revoked key', async () => {
  const response = await handleRequest(addItemsIntent('Brot'), () =>
    Promise.reject(new InvalidTokenError()),
  );
  assertEquals(response.response.outputSpeech?.text, TEXTS.invalidToken);
});

Deno.test('apologizes when the database is unreachable', async () => {
  const response = await handleRequest(addItemsIntent('Brot'), () =>
    Promise.reject(new Error('offline')),
  );
  assertEquals(response.response.outputSpeech?.text, TEXTS.unavailable);
});

Deno.test('says goodbye on stop and stays silent when the session ends', async () => {
  const stop = envelope({ type: 'IntentRequest', intent: { name: 'AMAZON.StopIntent' } });
  assertEquals((await handleRequest(stop, neverCalled)).response.outputSpeech?.text, TEXTS.goodbye);

  const ended = await handleRequest(envelope({ type: 'SessionEndedRequest' }), neverCalled);
  assertEquals(ended.response, {});
});
