// What the Holmal Alexa skill says and does, independent of HTTP and Supabase,
// so it can be tested without either. index.ts wires it to the outside world.

/** The parts of an Alexa request we use. Alexa sends much more. */
export interface AlexaRequestEnvelope {
  context?: { System?: { application?: { applicationId?: string } } };
  session?: { application?: { applicationId?: string } };
  request: {
    type: string;
    timestamp?: string;
    locale?: string;
    intent?: {
      name: string;
      slots?: Record<string, { name: string; value?: string }>;
    };
  };
}

export interface AlexaResponseEnvelope {
  version: '1.0';
  response: {
    outputSpeech?: { type: 'PlainText'; text: string };
    reprompt?: { outputSpeech: { type: 'PlainText'; text: string } };
    shouldEndSession?: boolean;
  };
}

/** Adds the spoken text to the list and returns the sentence to read out. */
export type AddItems = (spokenText: string, language: 'de' | 'en') => Promise<string>;

/** Thrown by AddItems when the database rejects the Holmal key. */
export class InvalidTokenError extends Error {}

/** Alexa recommends rejecting requests older than 150 seconds (replay protection). */
const MAX_REQUEST_AGE_MS = 150_000;

export const TEXTS = {
  welcome: 'Was soll auf die Einkaufsliste?',
  reprompt: 'Sag zum Beispiel: Milch, Eier und Brot.',
  help:
    'Sag mir einfach, was auf die Einkaufsliste soll, zum Beispiel: Milch, Eier und Brot. ' +
    'Was soll drauf?',
  notUnderstood: 'Das habe ich leider nicht verstanden. Was soll auf die Einkaufsliste?',
  goodbye: 'Bis bald!',
  invalidToken:
    'Der Holmal-Schlüssel für Alexa stimmt nicht mehr. Bitte erstelle in der App einen neuen.',
  unavailable: 'Holmal ist gerade nicht erreichbar. Bitte versuch es später noch einmal.',
} as const;

export type CheckResult = { ok: true } | { ok: false; reason: string };

/** Only our own skill may call the function, and only with fresh requests. */
export function checkRequest(
  envelope: AlexaRequestEnvelope,
  expectedSkillId: string,
  now: Date = new Date(),
): CheckResult {
  const skillId =
    envelope.context?.System?.application?.applicationId ??
    envelope.session?.application?.applicationId;
  if (!skillId || skillId !== expectedSkillId) {
    return { ok: false, reason: 'unknown-skill' };
  }

  const sentAt = Date.parse(envelope.request.timestamp ?? '');
  if (Number.isNaN(sentAt) || Math.abs(now.getTime() - sentAt) > MAX_REQUEST_AGE_MS) {
    return { ok: false, reason: 'stale-request' };
  }

  return { ok: true };
}

export async function handleRequest(
  envelope: AlexaRequestEnvelope,
  addItems: AddItems,
): Promise<AlexaResponseEnvelope> {
  const request = envelope.request;

  switch (request.type) {
    case 'LaunchRequest':
      return ask(TEXTS.welcome, TEXTS.reprompt);

    case 'IntentRequest':
      return handleIntent(envelope, addItems);

    case 'SessionEndedRequest':
      // Alexa does not accept speech here.
      return { version: '1.0', response: {} };

    default:
      return ask(TEXTS.notUnderstood, TEXTS.reprompt);
  }
}

async function handleIntent(
  envelope: AlexaRequestEnvelope,
  addItems: AddItems,
): Promise<AlexaResponseEnvelope> {
  const intent = envelope.request.intent;

  switch (intent?.name) {
    case 'AddItemsIntent': {
      const spokenText = intent.slots?.['items']?.value?.trim();
      if (!spokenText) {
        return ask(TEXTS.notUnderstood, TEXTS.reprompt);
      }
      try {
        return tell(await addItems(spokenText, languageOf(envelope)));
      } catch (error) {
        if (error instanceof InvalidTokenError) {
          return tell(TEXTS.invalidToken);
        }
        console.error('Adding items failed', error);
        return tell(TEXTS.unavailable);
      }
    }

    case 'AMAZON.HelpIntent':
      return ask(TEXTS.help, TEXTS.reprompt);

    case 'AMAZON.StopIntent':
    case 'AMAZON.CancelIntent':
    case 'AMAZON.NoIntent':
      return tell(TEXTS.goodbye);

    case 'AMAZON.NavigateHomeIntent':
      return { version: '1.0', response: { shouldEndSession: true } };

    default:
      // AMAZON.FallbackIntent and anything unexpected
      return ask(TEXTS.notUnderstood, TEXTS.reprompt);
  }
}

function languageOf(envelope: AlexaRequestEnvelope): 'de' | 'en' {
  return envelope.request.locale?.toLowerCase().startsWith('en') ? 'en' : 'de';
}

/** Says something and ends the conversation. */
function tell(text: string): AlexaResponseEnvelope {
  return {
    version: '1.0',
    response: { outputSpeech: { type: 'PlainText', text }, shouldEndSession: true },
  };
}

/** Says something and waits for an answer. */
function ask(text: string, reprompt: string): AlexaResponseEnvelope {
  return {
    version: '1.0',
    response: {
      outputSpeech: { type: 'PlainText', text },
      reprompt: { outputSpeech: { type: 'PlainText', text: reprompt } },
      shouldEndSession: false,
    },
  };
}
