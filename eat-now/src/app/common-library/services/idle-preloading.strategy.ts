import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { EMPTY, Observable, defer, timer } from 'rxjs';
import { mergeMap } from 'rxjs/operators';

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

const PRELOAD_DELAY_MS = 2500;

/**
 * Preloads lazy feature chunks after the first screen has rendered, so later navigation is instant,
 * without competing with the initial load:
 * - waits a few seconds, then for the browser to be idle;
 * - skips preloading on Save-Data or 2G connections;
 * - a route can opt out with `data: { preload: false }`.
 */
@Injectable({ providedIn: 'root' })
export class IdlePreloadingStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (route.data?.['preload'] === false || !this.networkAllowsPreload()) {
      return EMPTY;
    }
    return timer(PRELOAD_DELAY_MS).pipe(mergeMap(() => this.whenIdle()), mergeMap(() => load()));
  }

  private whenIdle(): Observable<void> {
    return defer(
      () =>
        new Promise<void>(resolve => {
          const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void })
            .requestIdleCallback;
          if (ric) {
            ric(() => resolve(), { timeout: 5000 });
          } else {
            setTimeout(resolve, 200);
          }
        }),
    );
  }

  private networkAllowsPreload(): boolean {
    const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    if (!connection) {
      return true;
    }
    return !connection.saveData && !/(^|-)2g$/.test(connection.effectiveType ?? '');
  }
}
