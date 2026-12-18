import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  SpeechProblem,
  SpeechRecognitionFailed,
  SpeechRecognizer,
} from '../../../core/speech/speech-recognizer';

/**
 * Input at the top of the list, like in Bring!: new items appear right below it,
 * and the keyboard never covers it. Suggestions appear below it while typing.
 * The keyboard stays open after adding, so several items can be entered in a row.
 * Where the browser supports it, a microphone lets you say several items at once.
 */
@Component({
  selector: 'app-add-item-bar',
  imports: [TranslocoPipe],
  template: `
    <form (submit)="submitText($event)">
      <div class="flex items-center gap-2">
        <input
          #textInput
          class="h-12 flex-1 rounded-full bg-surface px-5 text-[16px] outline-none focus-visible:outline-none placeholder:text-ink-muted focus-visible:ring-2 focus-visible:ring-accent"
          [placeholder]="placeholderKey() | transloco"
          [attr.aria-label]="'addItem.inputLabel' | transloco"
          autocomplete="off"
          autocapitalize="sentences"
          enterkeyhint="send"
          [value]="speech.isListening() ? speech.transcript() : text()"
          [readOnly]="speech.isListening() || isUnderstanding()"
          (input)="text.set(textInput.value)"
        />
        @if (speech.isSupported) {
          <button
            type="button"
            class="grid size-12 shrink-0 place-items-center rounded-full transition-colors"
            [class.bg-surface]="!speech.isListening()"
            [class.bg-danger-strong]="speech.isListening()"
            [class.text-white]="speech.isListening()"
            [class.animate-pulse]="speech.isListening()"
            [attr.aria-label]="
              (speech.isListening() ? 'addItem.stopListening' : 'addItem.speak') | transloco
            "
            [attr.aria-pressed]="speech.isListening()"
            (click)="toggleListening()"
          >
            <svg
              class="size-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0m6 6v3"
              />
            </svg>
          </button>
        }
        <button
          type="submit"
          class="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-colors disabled:bg-surface-raised disabled:text-ink-muted"
          [attr.aria-label]="'addItem.submit' | transloco"
          [disabled]="!text().trim()"
          (pointerdown)="keepKeyboardOpen($event)"
        >
          <svg
            class="size-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            aria-hidden="true"
          >
            <path stroke-linecap="round" d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>

      @if (suggestions().length > 0) {
        <ul
          class="-mx-3 mt-2 flex gap-2 overflow-x-auto px-3"
          [attr.aria-label]="'addItem.suggestions' | transloco"
        >
          @for (suggestion of suggestions(); track suggestion) {
            <li class="shrink-0">
              <button
                type="button"
                class="rounded-full bg-surface-raised px-3.5 py-2 text-[15px]"
                (pointerdown)="keepKeyboardOpen($event)"
                (click)="pickSuggestion(suggestion)"
              >
                {{ suggestion }}
              </button>
            </li>
          }
        </ul>
      }
    </form>
  `,
  host: { class: 'block' },
})
export class AddItemBar {
  readonly text = model('');
  readonly suggestions = input<string[]>([]);
  /** The AI is working on the last input ("mach mal Lasagne"). */
  readonly isUnderstanding = input(false);

  readonly itemSubmitted = output<string>();
  /** Everything said in one go, e.g. "Milch, Eier und Brot". */
  readonly itemsSpoken = output<string>();
  readonly speechFailed = output<SpeechProblem>();

  protected readonly speech = inject(SpeechRecognizer);
  private readonly language = inject(TranslocoService).getActiveLang();

  private readonly textInput = viewChild.required<ElementRef<HTMLInputElement>>('textInput');

  protected submitText(event: Event): void {
    event.preventDefault();
    this.submit(this.text());
  }

  protected pickSuggestion(suggestion: string): void {
    this.submit(suggestion);
  }

  protected readonly placeholderKey = computed(() => {
    if (this.speech.isListening()) {
      return 'addItem.listening';
    }
    return this.isUnderstanding() ? 'addItem.understanding' : 'addItem.placeholder';
  });

  protected async toggleListening(): Promise<void> {
    if (this.speech.isListening()) {
      this.speech.stop();
      return;
    }
    try {
      this.itemsSpoken.emit(await this.speech.listen(this.language));
    } catch (error) {
      this.speechFailed.emit(
        error instanceof SpeechRecognitionFailed ? error.problem : 'unavailable',
      );
    }
  }

  /** Buttons would otherwise take the focus away from the input and close the keyboard. */
  protected keepKeyboardOpen(event: PointerEvent): void {
    event.preventDefault();
  }

  private submit(itemText: string): void {
    if (!itemText.trim()) {
      return;
    }
    this.itemSubmitted.emit(itemText);
    this.text.set('');
    this.textInput().nativeElement.focus();
  }
}
