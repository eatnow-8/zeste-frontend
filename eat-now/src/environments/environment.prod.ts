import { AppEnvironment } from './environment.model';

/**
 * Production Environment Configuration
 * Used for production deployment
 */
export const environment: AppEnvironment = {
    production: true,
    envName: 'PROD',
    apiBaseUrl: 'http://3.216.48.104:5000',  // Update with actual production server URL
    uamApiBaseUrl: 'http://3.216.48.104:5000/uam',  // Update with actual production UAM URL
    zesteApiBaseUrl: 'http://3.216.48.104:5000/zestecore'  // Update with actual production Zeste URL
};
