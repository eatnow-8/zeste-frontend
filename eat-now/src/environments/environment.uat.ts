import { AppEnvironment } from './environment.model';

/**
 * UAT Environment Configuration
 * Used for User Acceptance Testing environment
 *
 * IMPORTANT: Replace API_HOST with the real UAT server hostname before deploying.
 */

// Single source of truth for the API host in this environment
const API_HOST = 'https://onehostel.in';
const COMMN_HOST = 'https://onehostel.in';

export const environment: AppEnvironment = {
    production: false,
    envName: 'UAT',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: `${COMMN_HOST}/ws`,
    sentryDsn: ''
};
