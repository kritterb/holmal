import { Environment } from './environment.model';

/** Used by `npm run start:mock`: no backend, no login, data lives in localStorage. */
export const environment: Environment = {
  dataSource: 'mock',
  supabase: null,
  vapidPublicKey: null,
};
