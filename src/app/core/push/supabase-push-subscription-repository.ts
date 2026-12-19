import { inject, Injectable } from '@angular/core';
import { SUPABASE_CLIENT } from '../supabase/supabase-client';
import { DeviceSubscription, PushSubscriptionRepository } from './push-subscription-repository';

@Injectable()
export class SupabasePushSubscriptionRepository extends PushSubscriptionRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  async save(subscription: DeviceSubscription, language: string): Promise<void> {
    const { error } = await this.supabase.rpc('save_push_subscription', {
      endpoint: subscription.endpoint,
      p256dh: subscription.p256dh,
      auth_key: subscription.auth,
      language,
    });
    if (error) {
      throw error;
    }
  }

  async delete(endpoint: string): Promise<void> {
    const { error } = await this.supabase.rpc('delete_push_subscription', { endpoint });
    if (error) {
      throw error;
    }
  }
}
