import { Provider } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth-service';
import { MockAuthService } from '../auth/mock-auth-service';
import { SupabaseAuthService } from '../auth/supabase-auth-service';
import { MockPushSubscriptionRepository } from '../push/mock-push-subscription-repository';
import { PushSubscriptionRepository } from '../push/push-subscription-repository';
import { SupabasePushSubscriptionRepository } from '../push/supabase-push-subscription-repository';
import { createSupabaseClient, SUPABASE_CLIENT } from '../supabase/supabase-client';
import { HouseholdRepository } from '../../features/household/data/household-repository';
import { MockHouseholdRepository } from '../../features/household/data/mock-household-repository';
import { MealRepository } from '../../features/meal-plan/data/meal-repository';
import { MealSuggestionRepository } from '../../features/meal-plan/data/meal-suggestion-repository';
import { MockMealRepository } from '../../features/meal-plan/data/mock-meal-repository';
import { MockMealSuggestionRepository } from '../../features/meal-plan/data/mock-meal-suggestion-repository';
import { SupabaseMealRepository } from '../../features/meal-plan/data/supabase-meal-repository';
import { SupabaseMealSuggestionRepository } from '../../features/meal-plan/data/supabase-meal-suggestion-repository';
import { SupabaseHouseholdRepository } from '../../features/household/data/supabase-household-repository';
import { ItemUnderstandingRepository } from '../../features/shopping/data/item-understanding-repository';
import { MockItemUnderstandingRepository } from '../../features/shopping/data/mock-item-understanding-repository';
import { SupabaseItemUnderstandingRepository } from '../../features/shopping/data/supabase-item-understanding-repository';
import { LocalShoppingRepository } from '../../features/shopping/data/local-shopping-repository';
import { ShoppingRepository } from '../../features/shopping/data/shopping-repository';
import { SupabaseShoppingRepository } from '../../features/shopping/data/supabase-shopping-repository';
import { ApiTokenRepository } from '../../features/voice/data/api-token-repository';
import { MockApiTokenRepository } from '../../features/voice/data/mock-api-token-repository';
import { SupabaseApiTokenRepository } from '../../features/voice/data/supabase-api-token-repository';

/**
 * Chooses the backend for login and data, based on the build environment:
 * Supabase in production, an in-browser fake for `npm run start:mock`.
 */
export function provideData(): Provider[] {
  const supabaseConfig = environment.supabase;

  if (environment.dataSource === 'mock' || !supabaseConfig) {
    return [
      { provide: AuthService, useClass: MockAuthService },
      { provide: HouseholdRepository, useClass: MockHouseholdRepository },
      { provide: ShoppingRepository, useClass: LocalShoppingRepository },
      { provide: ApiTokenRepository, useClass: MockApiTokenRepository },
      { provide: MealRepository, useClass: MockMealRepository },
      { provide: MealSuggestionRepository, useClass: MockMealSuggestionRepository },
      { provide: ItemUnderstandingRepository, useClass: MockItemUnderstandingRepository },
      { provide: PushSubscriptionRepository, useClass: MockPushSubscriptionRepository },
    ];
  }

  return [
    { provide: SUPABASE_CLIENT, useFactory: () => createSupabaseClient(supabaseConfig) },
    { provide: AuthService, useClass: SupabaseAuthService },
    { provide: HouseholdRepository, useClass: SupabaseHouseholdRepository },
    { provide: ShoppingRepository, useClass: SupabaseShoppingRepository },
    { provide: ApiTokenRepository, useClass: SupabaseApiTokenRepository },
    { provide: MealRepository, useClass: SupabaseMealRepository },
    { provide: MealSuggestionRepository, useClass: SupabaseMealSuggestionRepository },
    { provide: ItemUnderstandingRepository, useClass: SupabaseItemUnderstandingRepository },
    { provide: PushSubscriptionRepository, useClass: SupabasePushSubscriptionRepository },
  ];
}
