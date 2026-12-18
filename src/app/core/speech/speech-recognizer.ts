import { DOCUMENT, inject, Service, signal } from '@angular/core';

/** Why listening failed; the UI shows a matching hint. */
export type SpeechProblem = 'not-allowed' | 'no-speech' | 'unavailable';

export class SpeechRecognitionFailed extends Error {
  constructor(readonly problem: SpeechProblem) {
    super(`Speech recognition failed: ${problem}`);
  }
}

/**
 * Speech to text with the browser's Web Speech API.
 *
 * Not every browser has it: Safari on iOS does, but apps added to the Home Screen
 * may not (WebKit bug 225298). Check `isSupported` and hide the microphone otherwise.
 */
@Service()
export class SpeechRecognizer {
  private readonly recognitionClass = findRecognitionClass(inject(DOCUMENT).defaultView);
  private recognition: BrowserSpeechRecognition | null = null;

  readonly isSupported = this.recognitionClass !== null;
  readonly isListening = signal(false);
  /** What was understood so far, updated while the person is still speaking. */
  readonly transcript = signal('');

  /** Listens until the person stops talking; resolves with what they said. */
  listen(language: string): Promise<string> {
    if (!this.recognitionClass) {
      return Promise.reject(new SpeechRecognitionFailed('unavailable'));
    }
    this.stop();

    const recognition = new this.recognitionClass();
    recognition.lang = language === 'en' ? 'en-US' : 'de-DE';
    recognition.interimResults = true;
    recognition.continuous = false;
    this.recognition = recognition;
    this.transcript.set('');
    this.isListening.set(true);

    return new Promise((resolve, reject) => {
      let failure: SpeechProblem | null = null;

      recognition.onresult = (event) => {
        const text = Array.from(event.results, (result) => result[0]?.transcript ?? '').join('');
        this.transcript.set(text);
      };
      recognition.onerror = (event) => {
        failure = toProblem(event.error);
      };
      recognition.onend = () => {
        this.isListening.set(false);
        this.recognition = null;
        const text = this.transcript().trim();
        if (text) {
          resolve(text);
        } else {
          reject(new SpeechRecognitionFailed(failure ?? 'no-speech'));
        }
      };

      recognition.start();
    });
  }

  /** Stops listening; what was said so far is still delivered. */
  stop(): void {
    this.recognition?.stop();
  }
}

function toProblem(error: string): SpeechProblem {
  if (error === 'not-allowed' || error === 'service-not-allowed') {
    return 'not-allowed';
  }
  return error === 'no-speech' || error === 'aborted' ? 'no-speech' : 'unavailable';
}

// The Web Speech API isn't in TypeScript's DOM types; these are the parts we use.
interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type RecognitionClass = new () => BrowserSpeechRecognition;

function findRecognitionClass(window: Window | null): RecognitionClass | null {
  const candidates = window as unknown as {
    SpeechRecognition?: RecognitionClass;
    webkitSpeechRecognition?: RecognitionClass;
  } | null;
  return candidates?.SpeechRecognition ?? candidates?.webkitSpeechRecognition ?? null;
}
