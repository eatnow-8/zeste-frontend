import { AppEnvironment } from './environment.model';

/**
 * Development Environment Configuration
 * Used for local development with localhost endpoints
 *
 * IMPORTANT: Replace API_HOST with the real server hostname/IP before deploying.
 * This is the only place you need to change the host for each environment.
 */

// Single source of truth for the API host in this environment
const API_HOST = 'http://3.216.48.104:5000';

export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: API_HOST,
    wsBaseUrl: `${API_HOST}/ws`,
    sentryDsn: ''
};
