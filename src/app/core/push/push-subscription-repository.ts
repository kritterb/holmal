/** The parts of a browser PushSubscription the server needs to send to this device. */
export interface DeviceSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Remembers on the server which devices want push notifications. */
export abstract class PushSubscriptionRepository {
  abstract save(subscription: DeviceSubscription, language: string): Promise<void>;

  abstract delete(endpoint: string): Promise<void>;
}
