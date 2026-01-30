import { AppEnvironment } from './environment.model';

/**
 * QA Environment Configuration
 * Used for QA/testing environment
 */
export const environment: AppEnvironment = {
    production: false,
    envName: 'QA',
    apiBaseUrl: 'http://localhost:5001',  // Update with actual QA server URL
    uamApiBaseUrl: 'http://localhost:5001/uam',  // Update with actual QA UAM URL
    zesteApiBaseUrl: 'http://localhost:5001/zestecore'  // Update with actual QA Zeste URL
};
