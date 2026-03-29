import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpInterceptor,
  HttpHandler,
  HttpRequest,
  HttpResponse
} from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';

/**
 * Cache Interceptor
 * Caches GET requests and some POST paging requests to improve performance.
 * 
 * Addresses SWOT 4.5: HTTP Caching
 */
@Injectable()
export class CacheInterceptor implements HttpInterceptor {
  private cache = new Map<string, { response: HttpResponse<any>; expiry: number }>();
  private readonly CACHE_DURATION = 300000; // 5 minutes in ms

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Only cache GET requests or specific POST paging requests
    const isCacheable = req.method === 'GET' || 
                       (req.method === 'POST' && (req.url.includes('/list') || req.url.includes('/search')));

    if (!isCacheable) {
      // Invalidate cache on mutations to the same resource path
      this.invalidateCache(req.url);
      return next.handle(req);
    }

    const cacheKey = this.getCacheKey(req);
    const cached = this.cache.get(cacheKey);

    if (cached && cached.expiry > Date.now()) {
      return of(cached.response);
    }

    return next.handle(req).pipe(
      tap(event => {
        if (event instanceof HttpResponse) {
          this.cache.set(cacheKey, {
            response: event,
            expiry: Date.now() + this.CACHE_DURATION
          });
        }
      })
    );
  }

  private getCacheKey(req: HttpRequest<any>): string {
    return `${req.method}:${req.urlWithParams}:${JSON.stringify(req.body)}`;
  }

  private invalidateCache(url: string): void {
    // Basic invalidation: if we POST/PUT/DELETE to /tenant/create, 
    // we should ideally clear /tenant/list related cache.
    const resourcePath = url.split('/').slice(0, -1).join('/');
    this.cache.forEach((_, key) => {
      if (key.includes(resourcePath)) {
        this.cache.delete(key);
      }
    });
  }
}
