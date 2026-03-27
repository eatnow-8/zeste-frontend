/**
 * AppEnvironment Configuration Interface
 * Defines the structure for all environment-specific settings
 */
export interface AppEnvironment {
    production: boolean;
    envName: 'DEV' | 'QA' | 'UAT' | 'PROD';
    apiBaseUrl: string;
    uamApiBaseUrl: string;
    zesteApiBaseUrl: string;
    wsBaseUrl: string;
    /** Sentry DSN for error monitoring. Leave empty to disable. */
    sentryDsn: string;
}
