import { computed, DOCUMENT, effect, inject, Service, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwPush } from '@angular/service-worker';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from '../../../environments/environment';
import { notificationSetting } from './notification-setting';
import { DeviceSubscription, PushSubscriptionRepository } from './push-subscription-repository';

/**
 * Push notifications for this device ("Kai hat 3 Artikel auf die Liste gesetzt").
 * The server side is the notify-new-items Edge Function; Angular's service worker
 * shows the notifications and opens the app when one is tapped.
 */
@Service()
export class PushNotifications {
  private readonly swPush = inject(SwPush);
  private readonly repository = inject(PushSubscriptionRepository);
  private readonly transloco = inject(TranslocoService);
  private readonly window = inject(DOCUMENT).defaultView;

  private readonly subscription = toSignal(this.swPush.subscription, { initialValue: null });
  private readonly permission = signal(this.currentPermission());
  /** Turning on or off is in progress (the permission prompt may be open). */
  readonly isBusy = signal(false);

  readonly setting = computed(() =>
    notificationSetting({
      canPush: this.swPush.isEnabled && environment.vapidPublicKey !== null,
      isIosBrowserTab: (this.window?.navigator as { standalone?: boolean }).standalone === false,
      permission: this.permission(),
      isSubscribed: this.subscription() !== null,
    }),
  );

  constructor() {
    // Keeps the server up to date, e.g. after logging in as someone else on this device.
    effect(() => {
      const subscription = this.subscription();
      if (subscription && this.permission() === 'granted') {
        void this.save(subscription).catch(() => undefined);
      }
    });
  }

  /** Must be called from a tap: browsers only show the permission prompt then. */
  async turnOn(): Promise<void> {
    const serverPublicKey = environment.vapidPublicKey;
    if (!serverPublicKey) {
      return;
    }
    this.isBusy.set(true);
    try {
      const subscription = await this.swPush.requestSubscription({ serverPublicKey });
      await this.save(subscription);
    } finally {
      this.permission.set(this.currentPermission());
      this.isBusy.set(false);
    }
  }

  async turnOff(): Promise<void> {
    const subscription = this.subscription();
    if (!subscription) {
      return;
    }
    this.isBusy.set(true);
    try {
      await this.repository.delete(subscription.endpoint).catch(() => undefined);
      await this.swPush.unsubscribe();
    } finally {
      this.isBusy.set(false);
    }
  }

  private save(subscription: PushSubscription): Promise<void> {
    return this.repository.save(toDeviceSubscription(subscription), this.transloco.getActiveLang());
  }

  private currentPermission(): NotificationPermission | 'unavailable' {
    return this.window && 'Notification' in this.window
      ? this.window.Notification.permission
      : 'unavailable';
  }
}

function toDeviceSubscription(subscription: PushSubscription): DeviceSubscription {
  const { endpoint, keys } = subscription.toJSON();
  return {
    endpoint: endpoint ?? subscription.endpoint,
    p256dh: keys?.['p256dh'] ?? '',
    auth: keys?.['auth'] ?? '',
  };
}
