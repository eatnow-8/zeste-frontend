import { Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';

/**
 * Rate Limit Rule
 * Defines the maximum number of requests allowed within a given window (ms)
 * for endpoints matching a URL pattern.
 */
interface RateLimitRule {
  urlPattern: RegExp;
  maxRequests: number;
  windowMs: number;
}

/**
 * Per-key state tracked by the interceptor.
 */
interface RateLimitBucket {
  timestamps: number[];
}

/**
 * RateLimitInterceptor
 *
 * Frontend-side HTTP rate limiter. Prevents UI bugs, retry storms, and
 * accidental API abuse by throttling repeated calls to the same endpoint
 * within a sliding time window.
 *
 * Rules (evaluated top-to-bottom, first match wins):
 *  - Auth endpoints   → max 5 in 60 s   (brute-force login protection)
 *  - Mutation ops     → max 10 in 10 s  (POST/PUT/DELETE anti-spam)
 *  - List/search ops  → max 20 in 10 s  (pagination click spam)
 *  - Default          → max 30 in 10 s  (general safety valve)
 *
 * Why frontend rate limiting:
 *  - Prevents accidental request storms from rapid user interactions
 *  - Surfaces misconfigured retry/polling logic early in development
 *  - Reduces backend load for clearly abusive patterns before they hit the network
 *
 * NOTE: This is a client-side guard only. The backend must enforce its own
 *       rate limiting for security purposes.
 */
@Injectable()
export class RateLimitInterceptor implements HttpInterceptor {

  private readonly rules: RateLimitRule[] = [
    // Auth operations — strict limit to prevent brute-force on the client side
    {
      urlPattern: /\/auth\//i,
      maxRequests: 5,
      windowMs: 60_000
    },
    // File upload/download — heavyweight operations
    {
      urlPattern: /\/(upload|download|file)\//i,
      maxRequests: 5,
      windowMs: 30_000
    },
    // Mutation operations (create / update / delete)
    {
      urlPattern: /\/(create|update|delete|remove|save)\b/i,
      maxRequests: 10,
      windowMs: 10_000
    },
    // List & search operations
    {
      urlPattern: /\/(list|search|all|inquiry)\b/i,
      maxRequests: 20,
      windowMs: 10_000
    },
    // Default catch-all
    {
      urlPattern: /.*/,
      maxRequests: 30,
      windowMs: 10_000
    }
  ];

  /** url → bucket tracking request timestamps */
  private readonly buckets = new Map<string, RateLimitBucket>();

  intercept(
    req: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    const rule = this.matchRule(req.url);
    const key = this.buildKey(req);

    if (!this.isAllowed(key, rule)) {
      return throwError(() =>
        new Error(
          `Rate limit exceeded: too many requests to ${req.url}. ` +
          `Limit is ${rule.maxRequests} requests per ${rule.windowMs / 1000}s.`
        )
      );
    }

    return next.handle(req);
  }

  // ─── Private helpers ──────────────────────────────────────────────────────

  private matchRule(url: string): RateLimitRule {
    return this.rules.find(r => r.urlPattern.test(url)) ?? this.rules[this.rules.length - 1];
  }

  /**
   * Build a stable bucket key from method + path (strips query params + host).
   * Using method + path means GET /api/list and POST /api/list are tracked separately.
   */
  private buildKey(req: HttpRequest<unknown>): string {
    try {
      const url = new URL(req.url, window.location.origin);
      return `${req.method}::${url.pathname}`;
    } catch {
      return `${req.method}::${req.url}`;
    }
  }

  /**
   * Sliding-window check.
   * Records a timestamp for this request and prunes entries outside the window.
   * Returns true if the request is within the allowed quota.
   */
  private isAllowed(key: string, rule: RateLimitRule): boolean {
    const now = Date.now();

    if (!this.buckets.has(key)) {
      this.buckets.set(key, { timestamps: [] });
    }

    const bucket = this.buckets.get(key)!;

    // Remove timestamps outside the sliding window
    bucket.timestamps = bucket.timestamps.filter(
      t => now - t < rule.windowMs
    );

    if (bucket.timestamps.length >= rule.maxRequests) {
      return false;
    }

    bucket.timestamps.push(now);
    return true;
  }
}
