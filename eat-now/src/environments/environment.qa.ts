import { AppEnvironment } from './environment.model';

/**
 * QA Environment Configuration
 * Used for QA/testing environment
 */
export const environment: AppEnvironment = {
    production: false,
    envName: 'QA',
    apiBaseUrl: 'http://3.216.48.104:5000',
    uamApiBaseUrl: 'http://3.216.48.104:5000/uam',
    zesteApiBaseUrl: 'http://3.216.48.104:5000/zestecore',
    wsBaseUrl: 'http://3.216.48.104:5000/ws',
    sentryDsn: ''
};
