import { AppEnvironment } from './environment.model';

/**
 * UAT Environment Configuration
 * Used for User Acceptance Testing environment
 *
 * IMPORTANT: Replace API_HOST with the real UAT server hostname before deploying.
 */

// Single source of truth for the API host in this environment
const API_HOST = 'http://35.154.44.194:5000';
const COMMN_HOST = 'http://35.154.44.194:5003';

export const environment: AppEnvironment = {
    production: false,
    envName: 'UAT',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: `${COMMN_HOST}/ws`,
    sentryDsn: ''
};
