import { inject, Injectable } from '@angular/core';
import { StopWatching } from '../../../core/data/stop-watching';
import { SUPABASE_CLIENT } from '../../../core/supabase/supabase-client';
import { Household, HouseholdMember } from '../household';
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

  async loadMembers(householdId: string): Promise<HouseholdMember[]> {
    const { data, error } = await this.supabase.rpc('list_household_members', {
      target_household_id: householdId,
    });
    if (error) {
      throw error;
    }
    return data.map((member) => ({
      userId: member.user_id,
      displayName: member.display_name,
      role: member.role === 'owner' ? 'owner' : 'member',
      isMe: member.is_me,
    }));
  }

  async changeMyDisplayName(
    householdId: string,
    myUserId: string,
    displayName: string,
  ): Promise<void> {
    const { error } = await this.supabase
      .from('household_members')
      .update({ display_name: displayName.trim() })
      .eq('household_id', householdId)
      .eq('user_id', myUserId);
    if (error) {
      throw error;
    }
  }

  watchOnlineMembers(
    householdId: string,
    myUserId: string,
    onChange: (onlineUserIds: ReadonlySet<string>) => void,
  ): StopWatching {
    // Supabase Realtime Presence: every open app joins the channel under its user id.
    // When an app is closed or the phone locks, it drops out after a short timeout.
    const channel = this.supabase.channel(`household-presence:${householdId}`, {
      config: { presence: { key: myUserId } },
    });
    channel
      .on('presence', { event: 'sync' }, () => {
        onChange(new Set(Object.keys(channel.presenceState())));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void channel.track({ onlineSince: new Date().toISOString() });
        }
      });

    return () => void this.supabase.removeChannel(channel);
  }
}
