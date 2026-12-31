import { ErrorHandler, Injectable, Injector, NgZone } from '@angular/core';
import * as Sentry from '@sentry/angular';
import { ApiService } from '../../common-library/services/api.service';
import { environment } from '../../../environments/environment';

const GENERIC = 'An unexpected error occurred. Our team has been notified.';

/** Programming errors ("Cannot read properties of undefined") mean nothing to a user: they go to the log only. */
export function userMessage(error: any): string {
  const cause = error?.rejection ?? error?.originalError ?? error;
  const internal = cause instanceof TypeError || cause instanceof ReferenceError || cause instanceof RangeError
    || /cannot read properties|is not a function|is undefined/i.test(cause?.message || '');
  return internal ? GENERIC : cause?.message || GENERIC;
}

@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  constructor(private injector: Injector, private zone: NgZone) {}

  handleError(error: any): void {
    const apiService = this.injector.get(ApiService);

    // 1. Log to console in dev mode
    if (!environment.production) {
      console.error('Global Error caught by GlobalErrorHandler:', error);
    }

    // 2. Report to Sentry (always, if configured)
    Sentry.captureException(error.originalError || error);

    // 3. Show user-friendly toast (Premium UI experience)
    // Wrap in zone.run to ensure Angular catches the state change for OnPush components
    this.zone.run(() => {
      apiService.openSnackBar(userMessage(error), 'ERROR');
    });
  }
}
