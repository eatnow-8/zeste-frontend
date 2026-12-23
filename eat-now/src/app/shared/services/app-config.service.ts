import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { APIPath } from '../../common-library/api-enum';

export interface PublicAppConfig {
  revision: number;
  appName: string;
  shortName?: string;
  companyName?: string;
  aboutDescription?: string;
  logoUrl?: string;
  iconUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  themeColor?: string;
  backgroundColor?: string;
  supportEmail?: string;
  supportPhone?: string;
  supportWhatsapp?: string;
  website?: string;
  termsUrl?: string;
  privacyUrl?: string;
  timezone?: string;
  dateFormat?: string;
  financialYearStartMonth?: number;
  defaultLanguageCode: string;
  supportedLanguages?: string[];
  pwaEnabled?: boolean;
  release: {
    minVersionPwa?: string;
    latestVersionPwa?: string;
    minVersionAndroid?: string;
    latestVersionAndroid?: string;
    updateUrlAndroid?: string;
    forceUpdate?: boolean;
  };
  maintenance: { enabled: boolean; message?: string; endsAt?: string };
  flags: Record<string, boolean>;
}

export const DEFAULT_APP_CONFIG: PublicAppConfig = {
  revision: 0,
  appName: 'OneHostel',
  defaultLanguageCode: 'en',
  release: {},
  maintenance: { enabled: false },
  flags: {},
};

export const APP_CONFIG_STORAGE_KEY = 'oh-app-config';
const TIMEOUT_MS = 2000;
const REFRESH_MS = 5 * 60 * 1000;

/** True when version `a` is higher than `b` (dotted numbers; missing parts count as 0; junk counts as 0). */
export function isVersionHigher(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const pa = a.split('.').map(n => parseInt(n, 10) || 0);
  const pb = b.split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

/**
 * Platform config the CEO saves, as the app sees it. Plain `fetch` (not HttpClient) so no interceptor,
 * token or error toast is involved and it can run before bootstrap.
 */
@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly subject = new BehaviorSubject<PublicAppConfig>(this.readCached() ?? DEFAULT_APP_CONFIG);
  readonly config$ = this.subject.asObservable();
  private lastFetch = 0;
  private loaded = false;

  get config(): PublicAppConfig {
    return this.subject.value;
  }

  /** APP_INITIALIZER body: always resolves, within about 2 seconds. */
  init(): Promise<void> {
    this.apply(this.config);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - this.lastFetch > REFRESH_MS) void this.refresh();
    });
    return this.refresh(TIMEOUT_MS).then(() => {
      // Slow server at start-up: try once more in the background.
      if (!this.loaded) setTimeout(() => void this.refresh(), 5000);
    });
  }

  /** Fetches the config; on failure keeps the current (cached or default) copy. Never rejects. */
  async refresh(timeoutMs = 10000): Promise<void> {
    this.lastFetch = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(environment.apiBaseUrl + APIPath.APP_CONFIG_PUBLIC, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ requestObject: {} }),
        signal: ctrl.signal,
      });
      if (!res.ok) return;
      const body = await res.json();
      const data = body?.data;
      if (body?.success === false || !data || typeof data.appName !== 'string') return;
      const merged: PublicAppConfig = {
        ...DEFAULT_APP_CONFIG,
        ...data,
        release: { ...data.release },
        maintenance: { enabled: false, ...data.maintenance },
        flags: { ...data.flags },
      };
      // Nothing was saved since the last fetch: leave the title and subscribers alone.
      if (this.loaded && merged.revision && merged.revision === this.config.revision) return;
      try { localStorage.setItem(APP_CONFIG_STORAGE_KEY, JSON.stringify(merged)); } catch { /* storage full or blocked */ }
      this.loaded = true;
      this.subject.next(merged);
      this.apply(merged);
    } catch {
      /* timeout or network error: keep cached/default */
    } finally {
      clearTimeout(timer);
    }
  }

  private readCached(): PublicAppConfig | null {
    try {
      const raw = localStorage.getItem(APP_CONFIG_STORAGE_KEY);
      const c = raw ? JSON.parse(raw) : null;
      return c && typeof c.appName === 'string'
        ? { ...DEFAULT_APP_CONFIG, ...c, release: { ...c.release }, maintenance: { enabled: false, ...c.maintenance }, flags: { ...c.flags } }
        : null;
    } catch {
      return null;
    }
  }

  /** Branding image URLs are relative to the API origin (same-origin in production). */
  assetUrl(u?: string): string | undefined {
    if (!u) return undefined;
    return /^https?:\/\//i.test(u) || !u.startsWith('/') ? u : environment.apiBaseUrl + u;
  }

  private setIcon(selector: string, url?: string): void {
    const href = this.assetUrl(url);
    const el = document.querySelector(selector);
    if (!href || !el) return;
    el.setAttribute('href', href);
    el.removeAttribute('type'); // the shipped icon is SVG; the uploaded one is png/jpg/webp
  }

  private apply(c: PublicAppConfig): void {
    if (c.appName) document.title = c.appName;
    this.setIcon('link[rel="icon"]', c.faviconUrl);
    this.setIcon('link[rel="apple-touch-icon"]', c.iconUrl);
    if (c.themeColor && /^#[0-9a-fA-F]{6}$/.test(c.themeColor)) {
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.themeColor);
    }
  }
}
