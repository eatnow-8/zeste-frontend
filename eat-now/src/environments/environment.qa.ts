import { AppEnvironment } from './environment.model';

/**
 * QA Environment Configuration
 * Used for QA/testing environment
 *
 * IMPORTANT: Replace API_HOST with the real QA server hostname before deploying.
 */

// Single source of truth for the API host in this environment
const API_HOST = 'https://onehostel.in';
const COMMN_HOST = 'https://onehostel.in';

export const environment: AppEnvironment = {
    production: false,
    envName: 'QA',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: `${COMMN_HOST}/ws`,
    sentryDsn: ''
};
