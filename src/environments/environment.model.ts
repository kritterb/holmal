export type DataSource = 'mock' | 'supabase';

export interface SupabaseConfig {
  url: string;
  /** Public key, safe to ship in the frontend. Access is enforced by Row Level Security. */
  publishableKey: string;
}

export interface Environment {
  /** Where the app reads and writes its data. */
  dataSource: DataSource;
  supabase: SupabaseConfig | null;
  /**
   * Public half of the Web Push key pair (see supabase/functions/notify-new-items);
   * null turns push notifications off.
   */
  vapidPublicKey: string | null;
}
