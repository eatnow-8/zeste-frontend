import { Observable, throwError, of } from 'rxjs';
import { CommPage } from './webhook.models';

type Loose = Record<string, unknown>;

function isObject(v: unknown): v is Loose {
    return !!v && typeof v === 'object' && !Array.isArray(v);
}

/**
 * Communication endpoints answer with raw objects. A refusal comes back as `{success:false, message}`
 * (already announced by the interceptor / ApiService) and the offline guard returns `{error}`.
 * Turn both into an Observable error so callers only handle the happy path in `next`.
 */
export function unwrapComm<T>(res: unknown): Observable<T> {
    if (isObject(res) && (res['success'] === false || (typeof res['error'] === 'string' && !('id' in res)))) {
        const msg = (res['message'] as string) || (res['error'] as string) || 'The request could not be completed.';
        return throwError(() => new Error(msg));
    }
    return of(res as T);
}

/** Normalise a page answer (`{content,totalElements}`, `{data:[...]}` or a bare array) into CommPage. */
export function toPage<T>(res: unknown, page: number, size: number): CommPage<T> {
    if (Array.isArray(res)) {
        return { content: res as T[], totalElements: res.length, page, size };
    }
    if (isObject(res)) {
        const list = Array.isArray(res['content']) ? res['content']
            : Array.isArray(res['data']) ? res['data']
            : Array.isArray(res['responseObject']) ? res['responseObject']
            : null;
        if (list) {
            const total = typeof res['totalElements'] === 'number' ? res['totalElements']
                : typeof res['totalCount'] === 'number' ? res['totalCount']
                : list.length;
            return {
                content: list as T[],
                totalElements: total as number,
                page: typeof res['page'] === 'number' ? res['page'] as number : page,
                size: typeof res['size'] === 'number' ? res['size'] as number : size
            };
        }
        if (typeof res['id'] === 'string') {
            return { content: [res as unknown as T], totalElements: 1, page, size };
        }
    }
    return { content: [], totalElements: 0, page, size };
}
