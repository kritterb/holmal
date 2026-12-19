import { Component, inject, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { PushNotifications } from '../../../core/push/push-notifications';

/** "Benachrichtigungen" in the household menu: on/off, or why it isn't possible here. */
@Component({
  selector: 'app-notification-switch',
  imports: [TranslocoPipe],
  template: `
    @let setting = push.setting();
    <div class="flex items-center justify-between gap-3">
      <div class="min-w-0">
        <p id="notification-switch-label" class="text-[15px]">🔔 {{ 'push.label' | transloco }}</p>
        <p class="text-sm text-ink-muted" aria-live="polite">
          @switch (setting) {
            @case ('needs-install') {
              {{ 'push.needsInstall' | transloco }}
            }
            @case ('blocked') {
              {{ 'push.blocked' | transloco }}
            }
            @case ('unsupported') {
              {{ 'push.unsupported' | transloco }}
            }
            @default {
              {{ (failed() ? 'push.failed' : 'push.hint') | transloco }}
            }
          }
        </p>
      </div>
      @if (setting === 'on' || setting === 'off') {
        <button
          type="button"
          role="switch"
          class="relative h-8 w-13 shrink-0 rounded-full transition-colors disabled:opacity-60"
          [class.bg-accent]="setting === 'on'"
          [class.bg-canvas]="setting === 'off'"
          aria-labelledby="notification-switch-label"
          [attr.aria-checked]="setting === 'on'"
          [disabled]="push.isBusy()"
          (click)="toggle(setting === 'on')"
        >
          <span
            class="absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform"
            [class.translate-x-5]="setting === 'on'"
          ></span>
        </button>
      }
    </div>
  `,
})
export class NotificationSwitch {
  protected readonly push = inject(PushNotifications);
  protected readonly failed = signal(false);

  protected async toggle(isOn: boolean): Promise<void> {
    this.failed.set(false);
    try {
      await (isOn ? this.push.turnOff() : this.push.turnOn());
    } catch {
      this.failed.set(true);
    }
  }
}
