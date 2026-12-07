import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { AppModule } from './app/app.module';
import * as Sentry from '@sentry/angular';
import { environment } from './environments/environment';
import { applyRuntimeConfig } from './environments/runtime-config';

function initSentry(): void {
  if (!environment.sentryDsn) {
    return;
  }
  Sentry.init({
    dsn: environment.sentryDsn,
    environment: environment.envName,
    enabled: environment.production,
    tracesSampleRate: 0.2,
    replaysOnErrorSampleRate: 1.0,
    integrations: [Sentry.browserTracingIntegration()],
  });
}

// ─── Strip verbose console output in production ────────────────────────────────
if (environment.production) {
  window.console.log = () => {};
  window.console.debug = () => {};
  window.console.info = () => {};
  // console.warn and console.error are preserved for diagnostics
}

// Deploy-time gateway / load-balancer settings must be in place before any service reads `environment`.
applyRuntimeConfig(environment)
  .then(() => {
    initSentry();
    return platformBrowserDynamic().bootstrapModule(AppModule);
  })
  .catch(err => console.error(err));
