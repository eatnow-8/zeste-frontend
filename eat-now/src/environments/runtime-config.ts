import { AppEnvironment } from './environment.model';

/**
 * Deploy-time overrides read from `assets/runtime-config.json` before the app boots, so one build
 * artefact can be promoted across environments and pointed at any gateway / load balancer without
 * rebuilding. The Docker image writes this file from env vars at container start (see docker/).
 *
 * Every field is optional; an empty file `{}` keeps the compiled environment.
 * `apiBaseUrl: ""` means same origin: nginx (or the ALB) routes /uam, /zestecore, /subscriptioncore,
 * /communication, /api/v1/inv and /ws to the backend.
 */
export interface RuntimeConfig {
  apiBaseUrl?: string;
  wsBaseUrl?: string;
  sentryDsn?: string;
}

const RUNTIME_CONFIG_URL = 'assets/runtime-config.json';
const LOAD_TIMEOUT_MS = 3000;

/** Strips a trailing slash so paths can be appended safely. */
function normalise(url: string): string {
  return url.replace(/\/+$/, '');
}

/** Loads runtime-config.json (never cached) and applies it to `environment` in place. Never throws. */
export async function applyRuntimeConfig(environment: AppEnvironment): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
  try {
    const res = await fetch(RUNTIME_CONFIG_URL, { cache: 'no-store', signal: controller.signal });
    if (!res.ok) {
      return;
    }
    const cfg = (await res.json()) as RuntimeConfig;
    if (typeof cfg.apiBaseUrl === 'string') {
      const api = normalise(cfg.apiBaseUrl);
      environment.apiBaseUrl = api;
      environment.uamApiBaseUrl = `${api}/uam`;
      environment.zesteApiBaseUrl = api;
    }
    if (typeof cfg.wsBaseUrl === 'string' && cfg.wsBaseUrl) {
      environment.wsBaseUrl = normalise(cfg.wsBaseUrl);
    }
    if (typeof cfg.sentryDsn === 'string') {
      environment.sentryDsn = cfg.sentryDsn;
    }
  } catch {
    // Missing or malformed file: keep the compiled defaults.
  } finally {
    clearTimeout(timer);
  }
}

/** Turns a configured websocket base (absolute http(s)/ws(s) or same-origin path like `/ws`) into a ws(s) URL. */
export function resolveWsUrl(base: string): string {
  const absolute = new URL(base || '/ws', window.location.origin);
  absolute.protocol = absolute.protocol === 'https:' || absolute.protocol === 'wss:' ? 'wss:' : 'ws:';
  return absolute.toString().replace(/\/+$/, '');
}
