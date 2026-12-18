import { AppEnvironment } from './environment.model';

/**
 * Development Environment Configuration (ng serve / npm start)
 * The browser calls the backend server at http://onehostel.in directly.
 *
 * The backend must allow http://localhost:4200 in its CORS allowed origins.
 *
 * To change the backend, update API_HOST / COMMN_HOST below.
 */

const API_HOST = 'http://onehostel.in';
const COMMN_HOST = 'http://onehostel.in';

export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: `${COMMN_HOST}/ws`,
    sentryDsn: ''
};
