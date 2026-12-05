import { inject, Injectable } from '@angular/core';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import { Household } from '../household';
import { HouseholdRepository } from './household-repository';

@Injectable()
export class SupabaseHouseholdRepository extends HouseholdRepository {
  private readonly supabase = inject(SUPABASE_CLIENT);

  async loadMyHousehold(): Promise<Household | null> {
    // Row Level Security only returns households the user is a member of.
    const { data, error } = await this.supabase
      .from('households')
      .select('id, name, invite_code, shopping_lists (id, name, created_at)')
      .order('created_at')
      .order('created_at', { referencedTable: 'shopping_lists' })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!data) {
      return null;
    }
    return {
      id: data.id,
      name: data.name,
      inviteCode: data.invite_code,
      lists: data.shopping_lists.map((list) => ({ id: list.id, name: list.name })),
    };
  }

  async createHousehold(householdName: string, firstListName: string): Promise<void> {
    const { error } = await this.supabase.rpc('create_household', {
      household_name: householdName,
      first_list_name: firstListName,
    });
    if (error) {
      throw error;
    }
  }

  async joinHousehold(inviteCode: string): Promise<boolean> {
    const { data: householdId, error } = await this.supabase.rpc('join_household', {
      invite_code: inviteCode,
    });
    if (error) {
      throw error;
    }
    return householdId !== null;
  }
}
