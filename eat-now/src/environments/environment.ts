import { AppEnvironment } from './environment.model';

/**
 * Development Environment Configuration
 * Uses relative URLs so requests go through the Angular CLI proxy (proxy.conf.json),
 * which forwards them to the real backend. This avoids mixed-content and CORS errors
 * when the dev server runs on HTTPS.
 *
 * Proxy mapping (proxy.conf.json):
 *   /api  →  http://3.216.48.104:5000  (strips /api prefix)
 *
 * To change the backend target, edit proxy.conf.json.
 */




// const API_HOST = 'http://3.216.48.104:5000';

// export const environment: AppEnvironment = {
//     production: false,
//     envName: 'DEV',
//     apiBaseUrl: API_HOST,
//     uamApiBaseUrl: `${API_HOST}/uam`,
//     zesteApiBaseUrl: API_HOST,
//     wsBaseUrl: `${API_HOST}/ws`,
//     sentryDsn: ''
// };


export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    apiBaseUrl: '/api',
    uamApiBaseUrl: '/api/uam',
    zesteApiBaseUrl: '/api',
    wsBaseUrl: '/api/ws',
    sentryDsn: ''
};
