import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import {
  SpeechProblem,
  SpeechRecognitionFailed,
  SpeechRecognizer,
} from '../../../core/speech/speech-recognizer';

const PLUS_ICON_PATH = 'M12 5v14M5 12h14';
/** While open, a calm panel behind the field and suggestions, so the list doesn't show through. */
const OPEN_PANEL_CLASSES =
  '-mx-3 -mb-3 border-t border-line bg-canvas/95 px-3 py-3 backdrop-blur-lg';
const MICROPHONE_ICON_PATH =
  'M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0m6 6v3';

/**
 * Adding items, at the bottom within reach of the thumb.
 *
 * At rest it is just two round buttons: microphone and "+". Tapping "+" opens a
 * text field next to it that sits right above the keyboard; tapping elsewhere
 * folds it back into the button (the text is kept). The keyboard stays open after
 * adding, so several items can be entered in a row. While listening, the field
 * shows what was understood so far.
 */
@Component({
  selector: 'app-item-composer',
  imports: [TranslocoPipe],
  template: `
    @if (isOpen() && suggestions().length > 0) {
      <ul
        class="mb-2 flex gap-2 overflow-x-auto"
        [attr.aria-label]="'addItem.suggestions' | transloco"
      >
        @for (suggestion of suggestions(); track suggestion) {
          <li class="shrink-0">
            <button
              type="button"
              class="rounded-full bg-surface-raised px-3.5 py-2 text-[15px] shadow-md shadow-black/30"
              (pointerdown)="keepKeyboardOpen($event)"
              (click)="submit(suggestion)"
            >
              {{ suggestion }}
            </button>
          </li>
        }
      </ul>
    }

    <form class="flex items-center justify-end gap-3" (submit)="submitText($event)">
      @if (speech.isSupported && !isFocused()) {
        <button
          type="button"
          class="grid size-14 shrink-0 place-items-center rounded-full shadow-lg shadow-black/40 transition-colors"
          [class.bg-surface-raised]="!speech.isListening()"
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
            <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="microphoneIconPath" />
          </svg>
        </button>
      }

      <!-- Folded to 1 px at rest (iOS may not focus a zero-size field); grows when opened. -->
      <div
        class="min-w-0 transition-all duration-300 ease-out"
        [class.flex-1]="isOpen()"
        [class.max-w-px]="!isOpen()"
        [class.opacity-0]="!isOpen()"
        [class.max-w-full]="isOpen()"
        [class.opacity-100]="isOpen()"
      >
        <input
          #textInput
          class="h-14 w-full rounded-full bg-surface-raised px-5 text-[16px] shadow-lg shadow-black/40 outline-none placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          [placeholder]="placeholderKey() | transloco"
          [attr.aria-label]="'addItem.inputLabel' | transloco"
          [attr.aria-hidden]="!isOpen()"
          [tabIndex]="isOpen() ? 0 : -1"
          autocomplete="off"
          autocapitalize="sentences"
          enterkeyhint="send"
          [value]="speech.isListening() ? speech.transcript() : text()"
          [readOnly]="speech.isListening() || isUnderstanding()"
          (input)="text.set(textInput.value)"
          (focus)="isFocused.set(true)"
          (blur)="isFocused.set(false)"
          (keydown.escape)="textInput.blur()"
        />
      </div>

      <button
        type="button"
        class="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-accent-ink shadow-lg shadow-black/40 transition-transform active:scale-95"
        [attr.aria-label]="(isFocused() ? 'addItem.submit' : 'addItem.inputLabel') | transloco"
        (pointerdown)="isFocused() && keepKeyboardOpen($event)"
        (click)="plusTapped()"
      >
        <svg
          class="size-7"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          aria-hidden="true"
        >
          <path stroke-linecap="round" [attr.d]="plusIconPath" />
        </svg>
      </button>
    </form>
  `,
  host: {
    class: 'block transition duration-200 ease-out',
    '[class]': "isOpen() ? openPanelClasses : ''",
    '[class.translate-y-24]': 'isTuckedAway()',
    '[class.opacity-0]': 'isTuckedAway()',
    // Tucked-away buttons must not be tapped or focused.
    '[attr.inert]': "isTuckedAway() ? '' : null",
  },
})
export class ItemComposer {
  readonly text = model('');
  readonly suggestions = input<string[]>([]);
  /** The AI is working on the last input ("mach mal Lasagne"). */
  readonly isUnderstanding = input(false);
  /** The page asks to tuck the buttons away, e.g. while scrolling down. Ignored while open. */
  readonly prefersHidden = input(false);

  readonly itemSubmitted = output<string>();
  /** Everything said in one go, e.g. "Milch, Eier und Brot". */
  readonly itemsSpoken = output<string>();
  readonly speechFailed = output<SpeechProblem>();

  protected readonly speech = inject(SpeechRecognizer);
  private readonly language = inject(TranslocoService).getActiveLang();
  private readonly textInput = viewChild.required<ElementRef<HTMLInputElement>>('textInput');

  protected readonly plusIconPath = PLUS_ICON_PATH;
  protected readonly microphoneIconPath = MICROPHONE_ICON_PATH;
  protected readonly openPanelClasses = OPEN_PANEL_CLASSES;

  /** The text field has the focus (keyboard open). */
  protected readonly isFocused = signal(false);
  /** The field is unfolded: while typing, listening or waiting for the AI. */
  protected readonly isOpen = computed(
    () => this.isFocused() || this.speech.isListening() || this.isUnderstanding(),
  );
  protected readonly isTuckedAway = computed(() => this.prefersHidden() && !this.isOpen());

  protected readonly placeholderKey = computed(() => {
    if (this.speech.isListening()) {
      return 'addItem.listening';
    }
    return this.isUnderstanding() ? 'addItem.understanding' : 'addItem.placeholder';
  });

  /** Closed: open the field. Open: add what was typed. */
  protected plusTapped(): void {
    if (this.isFocused()) {
      this.submit(this.text());
    } else {
      this.focusInput();
    }
  }

  protected submitText(event: Event): void {
    event.preventDefault();
    this.submit(this.text());
  }

  protected submit(itemText: string): void {
    if (!itemText.trim()) {
      return;
    }
    this.itemSubmitted.emit(itemText);
    this.text.set('');
    this.focusInput();
  }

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

  /**
   * Must run directly inside the tap: iOS only opens the keyboard then.
   * preventScroll stops iOS from scrolling the page to the field.
   */
  private focusInput(): void {
    this.isFocused.set(true);
    this.textInput().nativeElement.focus({ preventScroll: true });
  }
}
