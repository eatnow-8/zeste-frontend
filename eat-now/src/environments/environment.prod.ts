import { AppEnvironment } from './environment.model';

/**
 * Production Environment Configuration
 * Used for production deployment
 */
export const environment: AppEnvironment = {
    production: true,
    envName: 'PROD',
    apiBaseUrl: 'http://3.216.48.104:5000',
    uamApiBaseUrl: 'http://3.216.48.104:5000/uam',
    zesteApiBaseUrl: 'http://3.216.48.104:5000',
    wsBaseUrl: 'http://3.216.48.104:5000/ws',
    sentryDsn: 'YOUR_SENTRY_DSN_HERE'
};
