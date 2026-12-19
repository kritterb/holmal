import { inject, Service } from '@angular/core';
import { Router } from '@angular/router';
import { HouseholdMembersStore } from '../../features/household/household-members-store';
import { HouseholdStore } from '../../features/household/household-store';
import { MealPlanStore } from '../../features/meal-plan/meal-plan-store';
import { ShoppingListStore } from '../../features/shopping/shopping-list-store';
import { PushNotifications } from '../push/push-notifications';
import { AuthService } from './auth-service';

/** Logs out and forgets everything that belonged to the previous user. */
@Service()
export class SignOut {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly shoppingListStore = inject(ShoppingListStore);
  private readonly mealPlanStore = inject(MealPlanStore);
  private readonly membersStore = inject(HouseholdMembersStore);
  private readonly householdStore = inject(HouseholdStore);
  private readonly pushNotifications = inject(PushNotifications);

  async run(): Promise<void> {
    // While still logged in: this device must not get the household's news anymore.
    await this.pushNotifications.turnOff().catch(() => undefined);
    await this.auth.signOut();
    this.shoppingListStore.closeList();
    this.mealPlanStore.disconnect();
    this.membersStore.disconnect();
    this.householdStore.clear();
    await this.router.navigateByUrl('/login');
  }
}
