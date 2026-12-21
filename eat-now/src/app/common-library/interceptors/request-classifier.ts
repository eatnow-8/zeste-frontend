import { HttpRequest } from '@angular/common/http';

/**
 * The Zeste v2 API is POST-only, so HTTP method alone can't tell reads from writes.
 * These trailing path segments are read-only on every service (see the v2 API sheet).
 */
const READ_SEGMENT =
  /\/(all|get-all|list|search|inquiry|get|by-id|by-code|count|current|usage|available|unread|unread-count|dashboard|summary|[a-z-]*-summary|event-types|deliveries|transactions|recent-[a-z-]+|status-breakdown|item-mappings|partial-orders|stock-movements|warehouse-capacity|active-alerts|nearest-inventory-stock|profile|global)$/i;

/** Paths that look like reads but have side effects or return files. */
const NEVER_SAFE = /\/(payments\/receipt|invoices\/download|files\/download|assets\/download|qr\/download|reports\/generate|webhooks\/test)$/i;

/** Path of a request URL without host, query or trailing slash. */
export function pathOf(url: string): string {
  try {
  // security-ok: dummy base only used to parse a relative path; nothing is requested
    return new URL(url, 'http://local').pathname.replace(/\/+$/, '');
  } catch {
    return url.split('?')[0].replace(/\/+$/, '');
  }
}

/** True when the request only reads data and can safely be retried or de-duplicated. */
export function isSafeRead(req: HttpRequest<unknown>): boolean {
  if (req.method === 'GET') {
    return true;
  }
  if (req.method !== 'POST' || req.responseType === 'blob') {
    return false;
  }
  return isSafeReadPath(pathOf(req.url));
}

/** Same check for a bare API path. */
export function isSafeReadPath(path: string): boolean {
  return READ_SEGMENT.test(path) && !NEVER_SAFE.test(path);
}

/** The resource family a path belongs to, e.g. `/zestecore/room-types/all` → `/zestecore/room-types`. */
export function resourceOf(url: string): string {
  const path = pathOf(url);
  return path.substring(0, path.lastIndexOf('/')) || path;
}
