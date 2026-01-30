/**
 * Environment Configuration Interface
 * Defines the structure for all environment-specific settings
 */
export interface AppEnvironment {
    production: boolean;
    envName: 'DEV' | 'QA' | 'UAT' | 'PROD';
    apiBaseUrl: string;
    uamApiBaseUrl: string;
    zesteApiBaseUrl: string;
}

/**
 * Development Environment Configuration
 * Used for local development with localhost endpoints
 */
export const environment: AppEnvironment = {
    production: false,
    envName: 'DEV',
    // apiBaseUrl: 'http://192.168.29.102:5000',
    //  uamApiBaseUrl: 'http://192.168.29.102:5000/uam',
    // zesteApiBaseUrl: 'http://192.168.29.102:5000/zestecore'
    apiBaseUrl: 'http://3.216.48.104:5000',
    uamApiBaseUrl: 'http://3.216.48.104:5000/uam',
    zesteApiBaseUrl: 'http://3.216.48.104:5000/zestecore'
};
