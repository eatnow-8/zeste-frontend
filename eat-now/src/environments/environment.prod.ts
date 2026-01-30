import { AppEnvironment } from './environment';

/**
 * Production Environment Configuration
 * Used for production deployment
 */
export const environment: AppEnvironment = {
    production: true,
    envName: 'PROD',
    apiBaseUrl: 'https://api.zeste.com',  // Update with actual production server URL
    uamApiBaseUrl: 'https://api.zeste.com/uam',  // Update with actual production UAM URL
    zesteApiBaseUrl: 'https://api.zeste.com/zestecore'  // Update with actual production Zeste URL
};
