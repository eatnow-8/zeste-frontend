import { Injectable, computed, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { Observable, of, throwError } from 'rxjs';
import { catchError, finalize, map, shareReplay } from 'rxjs/operators';
import { ApiService, apiErrorStatus } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import {
  AuditDetail,
  AuditFilters,
  AuditListResult,
  AuditSummary,
  CommonResponse,
  GlobalSearchRequest,
  GlobalSearchResult,
  SEARCH_MAX_DEPTH,
  SEARCH_MAX_PAGE_SIZE,
  SEARCH_MAX_QUERY_LENGTH,
  SearchEntityType,
} from './search.models';

/** Thrown when the server answers that search/audit is not switched on (HTTP 400 / status 400). */
export class SearchUnavailableError extends Error {
  constructor(message = 'Search and audit are not enabled on this server yet') {
    super(message);
    this.name = 'SearchUnavailableError';
  }
}

const AVAILABILITY_KEY = 'zeste.searchAvailable';

/**
 * Global search, audit trail and search reindex (zestecore).
 *
 * Both search/global and audit/search answer 400 until search is enabled on the server,
 * so the UI hides these features until a call succeeds: `available` is `null` while unknown,
 * `true` once a call succeeded and `false` after a probe failed. The probe runs once per session.
 */
@Injectable({ providedIn: 'root' })
export class SearchService {
  private readonly availableState = signal<boolean | null>(this.readCachedAvailability());

  /** null = not probed yet, true = enabled, false = not enabled on this server. */
  readonly available = this.availableState.asReadonly();
  readonly isAvailable = computed(() => this.availableState() === true);
  readonly available$ = toObservable(this.availableState);

  private probe$: Observable<boolean> | null = null;

  constructor(private api: ApiService) {}

  /**
   * Probes search once per session with a minimal, silent global search.
   * Resolves to the availability flag; later calls reuse the cached answer.
   */
  ensureAvailability(): Observable<boolean> {
    const known = this.availableState();
    if (known !== null) return of(known);
    // Offline: do not cache a negative answer, try again on the next call.
    if (!this.api.isOnline()) return of(false);
    if (!this.probe$) {
      this.probe$ = this.api
        .doPost<CommonResponse<GlobalSearchResult>>(
          APIPath.SEARCH_GLOBAL,
          { requestObject: { query: 'a', page: 0, size: 1 } },
          true,
        )
        .pipe(
          map(res => {
            const ok = !!res?.success;
            this.setAvailability(ok);
            return ok;
          }),
          // 400/403/404 = search is switched off (or not allowed) on this server: remember it for the session.
          // Network errors and 5xx are transient: hide for now but probe again on the next call.
          catchError(err => {
            const status = apiErrorStatus(err);
            if (status >= 400 && status < 500) {
              this.setAvailability(false);
            }
            return of(false);
          }),
          finalize(() => (this.probe$ = null)),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }
    return this.probe$;
  }

  /**
   * Searches residents, rooms, complaints and payments.
   * Query is trimmed to 100 chars, size capped at 50 and page*size at 5000.
   */
  globalSearch(query: string, types?: SearchEntityType[], page = 0, size = 20): Observable<GlobalSearchResult> {
    const safeSize = Math.min(Math.max(1, size), SEARCH_MAX_PAGE_SIZE);
    const maxPage = Math.max(0, Math.floor(SEARCH_MAX_DEPTH / safeSize) - 1);
    const body: GlobalSearchRequest = {
      query: (query || '').trim().slice(0, SEARCH_MAX_QUERY_LENGTH),
      page: Math.min(Math.max(0, page), maxPage),
      size: safeSize,
    };
    if (types && types.length) body.types = types;

    return this.api
      .doPost<CommonResponse<GlobalSearchResult>>(APIPath.SEARCH_GLOBAL, { requestObject: body }, true)
      .pipe(
        map(res => this.unwrap(res)),
        map(data => ({ total: data?.total ?? 0, page: data?.page ?? body.page, items: data?.items ?? [] })),
      );
  }

  /* ---------------- Audit trail (zestecore /audit/*) ---------------- */

  /** Empty fields are dropped; with nothing left the body is `{}`, which returns everything. */
  private auditBody(filters: AuditFilters): { requestObject?: Record<string, unknown> } {
    const o: Record<string, unknown> = {};
    (Object.keys(filters) as (keyof AuditFilters)[]).forEach(k => {
      const v = filters[k];
      if (v !== undefined && v !== null && v !== '') o[k] = typeof v === 'string' ? v.trim() : v;
    });
    return Object.keys(o).length ? { requestObject: o } : {};
  }

  /** Unwraps `{ success, message, data }`; a failure carries the server's message, meant to be shown as is. */
  private auditData<T>(res: CommonResponse<T>): T {
    if (!res?.success) throw new Error(res?.message || 'Could not load the audit trail');
    return res.data as T;
  }

  /** Table rows, newest first. */
  auditAll(filters: AuditFilters): Observable<AuditListResult> {
    return this.api
      .doPost<CommonResponse<AuditListResult>>(APIPath.AUDIT_ALL, this.auditBody(filters), true)
      .pipe(map(res => this.auditData(res)));
  }

  /** The three cards plus every dropdown's values; `result` is ignored by the server so the cards add up. */
  auditSummary(filters: AuditFilters): Observable<AuditSummary> {
    const { page: _p, size: _s, ...rest } = filters;
    return this.api
      .doPost<CommonResponse<AuditSummary>>(APIPath.AUDIT_SUMMARY, this.auditBody(rest), true)
      .pipe(map(res => this.auditData(res)));
  }

  /** One record plus up to 10 related ones. */
  auditById(id: string): Observable<AuditDetail> {
    return this.api
      .doPost<CommonResponse<AuditDetail>>(APIPath.AUDIT_BY_ID, { requestObject: { id } }, true)
      .pipe(map(res => this.auditData(res)));
  }

  /** CSV of the current filters (up to 5,000 rows, no paging). */
  auditDownload(filters: AuditFilters): Observable<Blob> {
    const { page: _p, size: _s, ...rest } = filters;
    return this.api.doPostBlob(APIPath.AUDIT_DOWNLOAD, this.auditBody(rest));
  }

  /** CEO only: rebuilds the search index in the background. */
  reindex(): Observable<CommonResponse<Record<string, never>>> {
    return this.api.doPost<CommonResponse<Record<string, never>>>(APIPath.SEARCH_REINDEX, { requestObject: {} });
  }

  /** Marks search as (un)available for the rest of the session. */
  setAvailability(available: boolean): void {
    this.availableState.set(available);
    try {
      sessionStorage.setItem(AVAILABILITY_KEY, String(available));
    } catch {
      /* storage blocked: keep the in-memory flag only */
    }
  }

  private unwrap<T>(res: CommonResponse<T>): T {
    if (res && res.success) {
      this.setAvailability(true);
      return res.data as T;
    }
    if (res?.status === 400) {
      this.setAvailability(false);
      throw new SearchUnavailableError(res.message || undefined);
    }
    throw new Error(res?.message || 'Search failed');
  }

  private readCachedAvailability(): boolean | null {
    try {
      const v = sessionStorage.getItem(AVAILABILITY_KEY);
      return v === 'true' ? true : v === 'false' ? false : null;
    } catch {
      return null;
    }
  }
}
