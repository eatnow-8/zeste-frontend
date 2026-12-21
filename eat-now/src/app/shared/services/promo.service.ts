import { Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { BehaviorSubject, debounceTime, filter } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { APP_VERSION } from '../../common-library/constants/app-version';
import { LoginService } from '../../auth/login.service';
import { AppConfigService } from './app-config.service';

export type PromoSlotCode = 'TOP_STRIP' | 'BOTTOM_CARD' | 'APP_OPEN_POPUP' | 'HOME_FEED';
export type PromoEventType = 'IMPRESSION' | 'CLICK' | 'DISMISS' | 'VIDEO_START' | 'VIDEO_Q1' | 'VIDEO_Q2' | 'VIDEO_Q3' | 'VIDEO_COMPLETE';

export interface PromoCta { type: 'URL' | 'PHONE' | 'WHATSAPP' | 'APP' | 'NONE'; value?: string; label?: string; fallbackUrl?: string }

export interface PromoItem {
  campaignId: string;
  creativeId: string;
  type: 'IMAGE' | 'VIDEO';
  mediaUrl: string;
  posterUrl?: string;
  aspect?: string;
  altText?: string;
  sponsorName?: string;
  sponsorLogoUrl?: string;
  cta?: PromoCta;
  dismissible?: boolean;
  sponsoredLabel?: string;
}

export type PromoSlots = Partial<Record<PromoSlotCode, PromoItem[]>>;

interface ServeData { revision?: string; ttlSeconds?: number; slots?: PromoSlots; locationWanted?: boolean }
interface ServeResponse { success?: boolean; data?: ServeData }
interface PromoEvent { campaignId: string; creativeId: string; slot: string; type: PromoEventType; at: string; sessionId: string }

const BACKOFF_MS = 5 * 60 * 1000;
const DEFAULT_TTL_S = 300;
/** Presigned URLs last 30 minutes; refetch a little before that even if ttlSeconds is longer. */
const URL_LIFETIME_MS = 25 * 60 * 1000;
const ELIGIBLE_ROLES = ['TENANT', 'SUPER_ADMIN', 'ADMIN', 'STAFF', 'PROPERTY_MANAGER', 'FINANCE_MANAGER', 'INVENTORY_MANAGER', 'OPERATIONS_MANAGER'];

@Injectable({ providedIn: 'root' })
export class PromoService {
  private readonly slotsSubject = new BehaviorSubject<PromoSlots>({});
  readonly slots$ = this.slotsSubject.asObservable();

  private cache = new Map<string, { slots: PromoSlots; at: number; ttlMs: number }>();
  private backoffUntil = 0;
  /** Device location rounded to ~1 km, kept for this tab only; null until the user allows it. */
  private geo: { lat: number; lng: number } | null = null;
  private geoAsked = false;
  private inFlightRoute = '';
  private dismissed = new Set<string>();
  private impressed = new Set<string>();
  private queue: PromoEvent[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly sessionId = this.readSessionId();

  constructor(
    private api: ApiService,
    private login: LoginService,
    private router: Router,
    private appConfig: AppConfigService,
  ) {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd), debounceTime(400))
      .subscribe(e => this.load(e.urlAfterRedirects));
    this.login.authState$.subscribe(on => {
      this.cache.clear();
      this.geo = null;
      this.geoAsked = false;
      this.dismissed.clear();
      this.impressed.clear();
      this.slotsSubject.next({});
      if (on) setTimeout(() => this.load(this.router.url), 400);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.flush();
    });
  }

  /** True for resident and owner sessions; never the CEO, never logged out. */
  get eligible(): boolean {
    return this.login.isUserLoggedIn() && !this.login.hasAnyRole(['CEO']) && this.login.hasAnyRole(ELIGIBLE_ROLES);
  }

  /** Loads (or reuses) the banners for a route and publishes them on `slots$`. Never throws. */
  load(url: string): void {
    const route = url.split('?')[0].split('#')[0];
    // The audit trail records every serve call, so serving promos here would add rows to the page being read.
    if (!this.eligible || route.includes('/auth') || route.includes('/audit-log')) {
      this.slotsSubject.next({});
      return;
    }
    const hit = this.cache.get(route);
    const age = hit ? Date.now() - hit.at : 0;
    if (hit && age < Math.min(hit.ttlMs, URL_LIFETIME_MS)) {
      this.slotsSubject.next(this.withoutDismissed(hit.slots));
      return;
    }
    if (Date.now() < this.backoffUntil || this.inFlightRoute === route) {
      this.slotsSubject.next({});
      return;
    }
    this.inFlightRoute = route;
    this.api
      .doPost<ServeResponse>(APIPath.PROMO_SERVE, {
        requestObject: { platform: 'PWA', appVersion: APP_VERSION, language: this.language(), route, ...(this.geo ?? {}) },
      }, true)
      .subscribe({
        next: res => {
          this.inFlightRoute = '';
          const d = res?.data;
          if (!res || res.success === false || !d) { this.fail(); return; }
          if (d.locationWanted && !this.geo && !this.geoAsked) { this.locate(route); return; }
          const slots = d.slots ?? {};
          this.cache.set(route, { slots, at: Date.now(), ttlMs: (d.ttlSeconds || DEFAULT_TTL_S) * 1000 });
          if (this.currentRoute() === route) this.slotsSubject.next(this.withoutDismissed(slots));
        },
        error: () => { this.inFlightRoute = ''; this.fail(); },
      });
  }

  /** Asks the browser for the position once per tab, then reloads the banners. A "no" simply keeps area campaigns hidden. */
  private locate(route: string): void {
    this.geoAsked = true;
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      p => {
        // 2 decimals is about 1 km: enough for an area campaign, not a street address.
        this.geo = { lat: Math.round(p.coords.latitude * 100) / 100, lng: Math.round(p.coords.longitude * 100) / 100 };
        this.cache.delete(route);
        this.load(this.router.url);
      },
      () => undefined,
      { maximumAge: 30 * 60 * 1000, timeout: 8000 });
  }

  record(item: PromoItem, slot: PromoSlotCode, type: PromoEventType): void {
    if (type === 'IMPRESSION' || type.startsWith('VIDEO_')) {
      // Once per session: impressions per campaign+slot, video milestones per campaign+creative.
      const key = type === 'IMPRESSION' ? `${item.campaignId}|${slot}` : `${type}|${item.campaignId}|${item.creativeId}`;
      if (this.impressed.has(key)) return;
      this.impressed.add(key);
    }
    this.queue.push({ campaignId: item.campaignId, creativeId: item.creativeId, slot, type, at: new Date().toISOString(), sessionId: this.sessionId });
    if (this.queue.length >= 10) { this.flush(); return; }
    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flush(), 5000);
  }

  dismiss(item: PromoItem, slot: PromoSlotCode): void {
    this.dismissed.add(item.campaignId);
    this.record(item, slot, 'DISMISS');
    this.slotsSubject.next(this.withoutDismissed(this.slotsSubject.value));
  }

  flush(): void {
    clearTimeout(this.flushTimer);
    if (!this.queue.length || !this.eligible) { this.queue = []; return; }
    const events = this.queue.splice(0, 50);
    // Dropped on failure: no retry.
    this.api.doPost(APIPath.PROMO_EVENTS, { requestObject: { events } }, true).subscribe({ error: () => undefined });
  }

  private fail(): void {
    this.backoffUntil = Date.now() + BACKOFF_MS;
    this.slotsSubject.next({});
  }

  private withoutDismissed(slots: PromoSlots): PromoSlots {
    const out: PromoSlots = {};
    for (const k of Object.keys(slots) as PromoSlotCode[]) {
      out[k] = (slots[k] ?? []).filter(i => !this.dismissed.has(i.campaignId));
    }
    return out;
  }

  private currentRoute(): string {
    return this.router.url.split('?')[0].split('#')[0];
  }

  private language(): string {
    return localStorage.getItem('app-lang') || this.appConfig.config.defaultLanguageCode || 'en';
  }

  private readSessionId(): string {
    try {
      let id = sessionStorage.getItem('oh-promo-session');
      if (!id) {
        id = Math.random().toString(36).slice(2) + Date.now().toString(36);
        sessionStorage.setItem('oh-promo-session', id);
      }
      return id;
    } catch {
      return Math.random().toString(36).slice(2);
    }
  }
}
