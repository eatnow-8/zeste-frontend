import { AppEnvironment } from './environment.model';

/**
 * Development Environment Configuration
 * Directly targets the backend server at http://3.216.48.104:5000
 *
 * NOTE: The Angular CLI proxy (proxy.conf.json) is no longer needed for
 * API routing. The service worker is disabled in dev mode so there are
 * no SSL or interception issues.
 *
 * To change the backend, update API_HOST below.
 */

const API_HOST = 'http://13.206.58.74:5000';
const COMMN_HOST = 'http://13.206.58.74:5003';

export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: `${COMMN_HOST}/ws`,
    sentryDsn: ''
};
