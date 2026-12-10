import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { LoginService } from '../../auth/login.service';

/** A starred page. `title` is a translation key (or plain text); `route` may carry `|query=params`. */
export interface FavoritePage {
  route: string;
  title: string;
  icon: string;
  iconFlipX?: boolean;
}

/**
 * Favorite (starred) pages, shared by the sidenav stars and the header "Favorites" card.
 * Saved per user in localStorage, in the order they were starred.
 */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly favoritesSubject = new BehaviorSubject<FavoritePage[]>([]);
  readonly favorites$ = this.favoritesSubject.asObservable();

  private loadedForKey: string | null = null;

  constructor(private loginService: LoginService) {
    this.reload();
  }

  get favorites(): FavoritePage[] {
    return this.favoritesSubject.value;
  }

  isFavorite(route: string): boolean {
    return this.favorites.some(f => f.route === route);
  }

  add(page: FavoritePage): void {
    if (this.isFavorite(page.route)) {
      return;
    }
    this.update([...this.favorites, { route: page.route, title: page.title, icon: page.icon, iconFlipX: page.iconFlipX }]);
  }

  remove(route: string): void {
    this.update(this.favorites.filter(f => f.route !== route));
  }

  toggle(page: FavoritePage): void {
    if (this.isFavorite(page.route)) {
      this.remove(page.route);
    } else {
      this.add(page);
    }
  }

  /** Splits a menu route like `/core/x|tab=y&z=1` into a path and query params for router.navigate. */
  static toNavigation(route: string): { path: string; queryParams: Record<string, string> } {
    const sepIdx = route.indexOf('|');
    if (sepIdx === -1) {
      return { path: route, queryParams: {} };
    }
    const queryParams: Record<string, string> = {};
    route.substring(sepIdx + 1).split('&').forEach(pair => {
      const eqIdx = pair.indexOf('=');
      if (eqIdx !== -1) {
        queryParams[pair.substring(0, eqIdx)] = pair.substring(eqIdx + 1);
      }
    });
    return { path: route.substring(0, sepIdx), queryParams };
  }

  /** Re-reads storage when the logged-in user has changed. */
  reload(): void {
    const key = this.storageKey();
    if (key === this.loadedForKey) {
      return;
    }
    this.loadedForKey = key;
    this.favoritesSubject.next(this.read(key));
  }

  /** Fills in current titles / icons from the menu (titles may change between releases). */
  refreshDetails(pages: Map<string, FavoritePage>): void {
    let changed = false;
    const next = this.favorites.map(f => {
      const page = pages.get(f.route);
      if (page && (page.title !== f.title || page.icon !== f.icon || !!page.iconFlipX !== !!f.iconFlipX)) {
        changed = true;
        return { ...f, title: page.title, icon: page.icon, iconFlipX: page.iconFlipX };
      }
      return f;
    });
    if (changed) {
      this.update(next);
    }
  }

  private update(next: FavoritePage[]): void {
    this.favoritesSubject.next(next);
    try {
      localStorage.setItem(this.storageKey(), JSON.stringify(next));
    } catch {
      // Storage full or blocked (private mode): favorites still work for this visit.
    }
  }

  private storageKey(): string {
    const user = this.loginService.getUserSession?.()?.username || 'anonymous';
    return `zeste_sidenav_favorites_${user}`;
  }

  /** Accepts the current format and the earlier one (a plain list of routes). */
  private read(key: string): FavoritePage[] {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed
        .map((entry: unknown): FavoritePage | null => {
          if (typeof entry === 'string') {
            return { route: entry, title: entry, icon: 'star' };
          }
          const e = entry as Partial<FavoritePage> | null;
          return e && typeof e.route === 'string'
            ? { route: e.route, title: typeof e.title === 'string' ? e.title : e.route, icon: typeof e.icon === 'string' ? e.icon : 'star', iconFlipX: !!e.iconFlipX }
            : null;
        })
        .filter((f): f is FavoritePage => f !== null);
    } catch {
      return [];
    }
  }
}
