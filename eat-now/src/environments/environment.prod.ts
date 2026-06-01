import { AppEnvironment } from './environment.model';

/**
 * Production Environment Configuration
 * Used for production deployment
 *
 * IMPORTANT: Replace API_HOST with your production domain name (e.g. https://api.zeste.in)
 * This is the only place you need to change the host for production.
 *
 * SENTRY SETUP (one-time, 5 minutes):
 * 1. Log in at https://sentry.io  (or create a free account)
 * 2. Create a new project → Platform: JavaScript → Angular
 * 3. Copy the DSN shown in Project Settings → Client Keys (DSN)
 * 4. Replace the empty string below with your DSN
 *    e.g.  sentryDsn: 'https://abc123@o123456.ingest.sentry.io/789'
 * 5. Rebuild and deploy — errors will appear in your Sentry dashboard immediately
 */

// Single source of truth for the API host in production
const API_HOST = 'http://13.206.58.74:5000'; // TODO: Replace with production domain, e.g. https://api.zeste.in
const COMMN_HOST = 'http://13.206.58.74:5003';
export const environment: AppEnvironment = {
    production: true,
    envName: 'PROD',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: '${COMMN_HOST}/ws', // TODO: update to wss:// for production domain
    // TODO: Replace with your real Sentry DSN from https://sentry.io/settings/<org>/projects/<project>/keys/
    sentryDsn: ''
};
