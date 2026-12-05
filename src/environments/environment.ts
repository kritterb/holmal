import { Environment } from './environment.model';

// Until Supabase is connected, the default build also runs on mock data.
export const environment: Environment = {
  dataSource: 'mock',
};
