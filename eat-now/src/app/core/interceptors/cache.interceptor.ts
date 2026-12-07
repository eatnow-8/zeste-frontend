import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { finalize, share, tap } from 'rxjs/operators';
import { isSafeRead, pathOf, resourceOf } from '../../common-library/interceptors/request-classifier';

interface CacheEntry {
  response: HttpResponse<unknown>;
  expiry: number;
}

/**
 * Reference data that many screens load (dropdown sources). Changes rarely and is safe to reuse briefly.
 * Operational data (payments, ledgers, stock, complaints) is never cached: money and stock must be live.
 */
const CACHEABLE =
  /\/(zestecore\/(room-types|amenities|floors|mealtype|complainttypes|system-config)\/(all|list|get)|api\/v1\/inv\/item-type\/get-all|subscriptioncore\/plans\/available|communication\/webhooks\/event-types|uam\/(privileges|roles)\/get-all)$/i;
const TTL_MS = 60_000;
const MAX_ENTRIES = 200;

/**
 * - In-flight de-duplication for every safe read: identical concurrent requests (same user, path, body)
 *   share one network call — e.g. several dropdowns asking for room types on the same screen.
 * - A short TTL cache for the reference endpoints above.
 * - Any write to a resource family (create/update/delete/...) invalidates that family's cache.
 * Keys include the Authorization header, so one user's data is never served to another after re-login.
 */
@Injectable()
export class CacheInterceptor implements HttpInterceptor {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly inFlight = new Map<string, Observable<HttpEvent<unknown>>>();

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!isSafeRead(req)) {
      if (req.method !== 'GET') {
        this.invalidate(resourceOf(req.url));
      }
      return next.handle(req);
    }

    const key = this.keyOf(req);
    const cacheable = CACHEABLE.test(pathOf(req.url));
    if (cacheable) {
      const hit = this.cache.get(key);
      if (hit && hit.expiry > Date.now()) {
        return of(hit.response.clone());
      }
      this.cache.delete(key);
    }

    const pending = this.inFlight.get(key);
    if (pending) {
      return pending;
    }

    const shared = next.handle(req).pipe(
      tap(event => {
        if (cacheable && event instanceof HttpResponse && event.ok && this.isSuccessBody(event.body)) {
          this.store(key, event);
        }
      }),
      finalize(() => this.inFlight.delete(key)),
      share(),
    );
    this.inFlight.set(key, shared);
    return shared;
  }

  /** Business errors arrive as HTTP 200 with success:false; never cache those. */
  private isSuccessBody(body: unknown): boolean {
    return !(body && typeof body === 'object' && (body as { success?: unknown }).success === false);
  }

  private store(key: string, response: HttpResponse<unknown>): void {
    if (this.cache.size >= MAX_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) {
        this.cache.delete(oldest);
      }
    }
    this.cache.set(key, { response, expiry: Date.now() + TTL_MS });
  }

  private keyOf(req: HttpRequest<unknown>): string {
    const auth = req.headers.get('Authorization') ?? '';
    const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? null);
    return `${auth.slice(-24)}|${req.method}|${req.urlWithParams}|${body}`;
  }

  private invalidate(resource: string): void {
    for (const key of this.cache.keys()) {
      if (key.includes(resource + '/')) {
        this.cache.delete(key);
      }
    }
  }
}
