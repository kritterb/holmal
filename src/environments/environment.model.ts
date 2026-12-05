export type DataSource = 'mock' | 'supabase';

export interface Environment {
  /** Where the app reads and writes its data. */
  dataSource: DataSource;
}
