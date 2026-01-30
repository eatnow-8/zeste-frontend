import { AppEnvironment } from './environment.model';

/**
 * UAT Environment Configuration
 * Used for User Acceptance Testing environment
 */
export const environment: AppEnvironment = {
    production: false,
    envName: 'UAT',
    apiBaseUrl: 'http://localhost:5002',  // Update with actual UAT server URL
    uamApiBaseUrl: 'http://localhost:5002/uam',  // Update with actual UAT UAM URL
    zesteApiBaseUrl: 'http://localhost:5002/zestecore'  // Update with actual UAT Zeste URL
};
