import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { CopyField } from '../../shared/copy-field';
import { ApiToken } from './api-token';
import { ApiTokenRepository } from './data/api-token-repository';

/**
 * Explains how to add items with Alexa and manages the personal keys the Alexa
 * skill uses. A new key is shown exactly once.
 */
@Component({
  selector: 'app-voice-assistant-page',
  imports: [CopyField, DatePipe, RouterLink, TranslocoPipe],
  templateUrl: './voice-assistant-page.html',
})
export class VoiceAssistantPage implements OnInit {
  private readonly repository = inject(ApiTokenRepository);
  private readonly transloco = inject(TranslocoService);

  protected readonly alexaEndpoint = this.repository.alexaEndpoint;
  protected readonly language = this.transloco.getActiveLang();

  protected readonly tokens = signal<ApiToken[]>([]);
  protected readonly newToken = signal<string | null>(null);
  protected readonly newTokenLabel = signal(this.transloco.translate('voice.defaultLabel'));
  protected readonly isBusy = signal(false);
  protected readonly hasError = signal(false);

  ngOnInit(): void {
    void this.loadTokens();
  }

  protected async createToken(event: Event): Promise<void> {
    event.preventDefault();
    await this.run(async () => {
      this.newToken.set(await this.repository.createToken(this.newTokenLabel().trim()));
      await this.loadTokens();
    });
  }

  /** Hides the key just shown and brings back the form, e.g. for a key for another device. */
  protected startAnotherToken(): void {
    this.newToken.set(null);
  }

  protected async revokeToken(token: ApiToken): Promise<void> {
    await this.run(async () => {
      await this.repository.revokeToken(token.id);
      await this.loadTokens();
    });
  }

  private async loadTokens(): Promise<void> {
    await this.run(async () => this.tokens.set(await this.repository.loadMyTokens()));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.isBusy.set(true);
    this.hasError.set(false);
    try {
      await action();
    } catch {
      this.hasError.set(true);
    } finally {
      this.isBusy.set(false);
    }
  }
}
