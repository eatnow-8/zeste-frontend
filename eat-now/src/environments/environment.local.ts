import { AppEnvironment } from './environment.model';

/** Local development: targets the backend running on this machine (gateway :5000, communication :5003). */
const API_HOST = 'http://localhost:5000';
const COMMN_HOST = 'http://localhost:5003';

export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    apiBaseUrl: API_HOST,
    uamApiBaseUrl: `${API_HOST}/uam`,
    zesteApiBaseUrl: `${API_HOST}`,
    wsBaseUrl: `${COMMN_HOST}/ws`,
    sentryDsn: ''
};
