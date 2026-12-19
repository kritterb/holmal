import { Injectable } from '@angular/core';
import { DeviceSubscription, PushSubscriptionRepository } from './push-subscription-repository';

/** Mock mode has no server that could send pushes. */
@Injectable()
export class MockPushSubscriptionRepository extends PushSubscriptionRepository {
  async save(_subscription: DeviceSubscription, _language: string): Promise<void> {}

  async delete(_endpoint: string): Promise<void> {}
}
