import { AppEnvironment } from './environment.model';

/**
 * Production environment.
 *
 * The app talks to the API on its OWN origin. nginx in the frontend image (or the ALB in front of it)
 * routes /uam, /zestecore, /subscriptioncore, /communication, /api/v1/inv and /ws to the backend
 * gateway, so there are no hard-coded hosts, no CORS, and the backend can scale behind the load
 * balancer freely. The upstream is set per deployment with the API_UPSTREAM / WS_UPSTREAM env vars
 * of the frontend container (see Dockerfile and docker/nginx.conf.template).
 *
 * To call a different origin instead (e.g. a static host with no proxy), set `apiBaseUrl` /
 * `wsBaseUrl` in assets/runtime-config.json at deploy time — no rebuild needed.
 *
 * Sentry: set `sentryDsn` here or in runtime-config.json.
 */
export const environment: AppEnvironment = {
    production: true,
    envName: 'PROD',
    apiBaseUrl: '',
    uamApiBaseUrl: '/uam',
    zesteApiBaseUrl: '',
    wsBaseUrl: '/ws',
    sentryDsn: ''
};
