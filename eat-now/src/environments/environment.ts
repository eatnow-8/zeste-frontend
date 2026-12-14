import { AppEnvironment } from './environment.model';

/**
 * Development Environment Configuration (ng serve / npm start)
 *
 * The app calls its own origin (http://localhost:4200). The dev server forwards /uam, /zestecore,
 * /subscriptioncore, /communication, /api/v1/inv and /ws to the backend at 35.154.44.194
 * (see proxy.conf.js), so the backend's CORS allow-list does not block local testing.
 *
 * To change the backend for local testing, update API_TARGET / WS_TARGET in proxy.conf.js.
 */
export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    apiBaseUrl: '',
    uamApiBaseUrl: '/uam',
    zesteApiBaseUrl: '',
    wsBaseUrl: '/ws',
    sentryDsn: ''
};
