import { Environment } from './environment.model';

/** Used by `npm run start:mock`: no backend, data lives in localStorage. */
export const environment: Environment = {
  dataSource: 'mock',
};
