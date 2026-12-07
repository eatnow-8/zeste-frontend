import { Injectable } from '@angular/core';
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Observable, throwError, timer } from 'rxjs';
import { retry, timeout } from 'rxjs/operators';
import { isSafeRead } from './request-classifier';

/** Statuses worth retrying: network drop (0), bad gateway / unavailable / gateway timeout. */
const RETRYABLE_STATUS = new Set([0, 502, 503, 504]);
const MAX_RETRIES = 2;
const BASE_DELAY_MS = 400;
const MAX_DELAY_MS = 4000;
/** Longest Retry-After we are willing to wait silently before giving up and showing the 429. */
const MAX_RETRY_AFTER_MS = 5000;
const READ_TIMEOUT_MS = 30_000;
const WRITE_TIMEOUT_MS = 60_000;

/**
 * Client-side resilience for a horizontally scaled backend behind a load balancer.
 *
 * - Safe reads (list/search/inquiry/...) are retried with exponential backoff + full jitter when the
 *   gateway returns 502/503/504 or the connection drops, so a pod being drained or restarted is
 *   absorbed instead of surfacing an error. Jitter stops every open tab retrying in lockstep.
 * - 429 on a safe read honours `Retry-After` once when the wait is short.
 * - Writes are NEVER retried automatically (payments, stock moves, etc. are not idempotent unless
 *   the caller sends an idempotencyKey); they only get a timeout.
 * - Blob downloads and the websocket are left alone.
 */
@Injectable()
export class HttpResilienceInterceptor implements HttpInterceptor {
  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const safe = isSafeRead(req);
    const handled = next.handle(req).pipe(timeout(safe ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS));
    if (!safe) {
      return handled;
    }
    return handled.pipe(
      retry({
        count: MAX_RETRIES,
        delay: (error: unknown, attempt: number) => {
          if (!(error instanceof HttpErrorResponse)) {
            return throwError(() => error);
          }
          if (error.status === 429) {
            const waitMs = this.retryAfterMs(error);
            return attempt === 1 && waitMs !== null && waitMs <= MAX_RETRY_AFTER_MS
              ? timer(waitMs)
              : throwError(() => error);
          }
          if (!RETRYABLE_STATUS.has(error.status)) {
            return throwError(() => error);
          }
          const ceiling = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** (attempt - 1));
          return timer(Math.round(Math.random() * ceiling));
        },
      }),
    );
  }

  /** Retry-After is either delta-seconds or an HTTP date. */
  private retryAfterMs(error: HttpErrorResponse): number | null {
    const header = error.headers?.get('Retry-After');
    if (!header) {
      return null;
    }
    const seconds = Number(header);
    if (Number.isFinite(seconds)) {
      return Math.max(0, seconds * 1000);
    }
    const date = Date.parse(header);
    return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
  }
}
