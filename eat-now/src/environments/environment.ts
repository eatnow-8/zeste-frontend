import { AppEnvironment } from './environment.model';

/**
 * Development Environment Configuration
 * Used for local development with localhost endpoints
 */
export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',

    // apiBaseUrl: 'http://192.168.29.102:5000',
    //  uamApiBaseUrl: 'http://192.168.29.102:5000/uam',
    // zesteApiBaseUrl: 'http://192.168.29.102:5000/zestecore'
    apiBaseUrl: 'http://3.216.48.104:5000',
    uamApiBaseUrl: 'http://3.216.48.104:5000/uam',
    zesteApiBaseUrl: 'http://3.216.48.104:5000',
    wsBaseUrl: 'http://3.216.48.104:5000/ws',
    sentryDsn: ''
};

