import { Injectable } from '@angular/core';
import { Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { filter, startWith } from 'rxjs/operators';
import { BreadcrumbItem } from '../../common-library/breadcrumb.model';
import { TranslateService } from '@ngx-translate/core';

@Injectable({
  providedIn: 'root'
})
export class BreadcrumbService {
  private breadcrumbsSubject = new BehaviorSubject<BreadcrumbItem[]>([]);
  private overrideUrl: string | null = null;

  readonly breadcrumbs: Observable<BreadcrumbItem[]> = this.breadcrumbsSubject.asObservable();

  constructor(
    private router: Router,
    private translateService: TranslateService
  ) {
    this.initializeBreadcrumbs();
  }

  /**
   * Initialize breadcrumb tracking
   */
  private initializeBreadcrumbs(): void {
    // Subscribe to navigation events and trigger an initial build
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        // Force an initial update
        startWith(new NavigationEnd(0, this.router.url, this.router.url))
      )
      .subscribe((event) => {
        // If there's a manual override set for this exact URL, preserve it
        if (this.overrideUrl === event.urlAfterRedirects || this.overrideUrl === this.router.url) {
          return;
        }

        // Reset override for new navigation
        this.overrideUrl = null;
        // Use a small timeout to ensure the router state is fully updated
        setTimeout(() => this.buildBreadcrumbs(), 0);
      });
  }

  /**
   * Build breadcrumbs from route
   */
  private buildBreadcrumbs(): void {
    const root = this.router.routerState.root;
    const breadcrumbs: BreadcrumbItem[] = [];
    this.createBreadcrumbs(root, '', breadcrumbs);

    // Deduplicate labels to avoid repeats
    const uniqueBreadcrumbs: BreadcrumbItem[] = [];
    const seenLabels = new Set<string>();

    for (const bc of breadcrumbs) {
      if (!seenLabels.has(bc.label)) {
        uniqueBreadcrumbs.push(bc);
        seenLabels.add(bc.label);
      }
    }

    // Always prepend a Home link if not already starting with Home (Dashboard)
    if (uniqueBreadcrumbs.length > 0 && uniqueBreadcrumbs[0].label !== 'Home') {
      uniqueBreadcrumbs.unshift({
        label: 'Home',
        url: '/core/dashboard',
        icon: 'dashboard',
        clickable: true
      });
    }

    this.breadcrumbsSubject.next(this.cleanBreadcrumbList(uniqueBreadcrumbs));
  }

  /**
   * Final pass cleanup for a list of breadcrumbs
   */
  private cleanBreadcrumbList(items: BreadcrumbItem[]): BreadcrumbItem[] {
    return items.map(item => ({
      ...item,
      label: this.cleanLabel(item.label)
    }));
  }

  /**
   * Recursive helper to build breadcrumbs
   */
  private createBreadcrumbs(
    route: ActivatedRoute | null,
    url: string = '',
    breadcrumbs: BreadcrumbItem[] = []
  ): void {
    if (!route) return;

    const children: ActivatedRoute[] = route.children;

    for (const child of children) {
      const routeURL: string = child.snapshot.url
        .map(segment => segment.path)
        .join('/');

      let nextUrl = url;
      if (routeURL !== '') {
        nextUrl += `/${routeURL}`;
      }

      let label = child.snapshot.data['breadcrumb'];
      const icon = child.snapshot.data['icon'];
      
      // Determine if route represents a clickable view component (rather than layout/redirect wrapper)
      let clickable = true;
      if (child.routeConfig) {
        clickable = !!(child.routeConfig.component || child.routeConfig.loadComponent);
      }

      if (label !== false) {
        if (typeof label === 'function') {
          label = label(child.snapshot);
        }

        // Fallback
        if (!label && routeURL !== '') {
          const parts = routeURL.split('/').filter((p: string) => !!p);
          label = parts[parts.length - 1];
        }

        if (label) {
          // Home mapping
          if (typeof label === 'string' && label.toLowerCase() === 'dashboard' && breadcrumbs.length === 0) {
            label = 'Home';
          }

          breadcrumbs.push({
            label: this.cleanLabel(label),
            url: nextUrl || '/',
            icon,
            clickable
          });
        }
      }

      this.createBreadcrumbs(child, nextUrl, breadcrumbs);
    }
  }

  /**
   * Universal label cleaner to ensure pixel-perfect text
   */
  private cleanLabel(value: any): string {
    if (!value) return '';
    let str = String(value).trim();

    // 1. Translate if it's a dynamic lookup key
    if (this.translateService) {
      str = this.translateService.instant(str);
    }

    // 2. ABSOLUTE PURGE: Replace hyphens, underscores, slashes, and backslashes with spaces
    str = str.replace(/[-_/\\]/g, ' ');

    // 3. WHITELIST: Only allow alphanumeric and spaces
    str = str.replace(/[^a-zA-Z0-9\s]/g, '');

    const segments = str.split(/\s+/).filter(s => !!s);
    if (segments.length === 0) return '';

    return segments
      .map(seg => seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase())
      .join(' ');
  }

  /**
   * Get current breadcrumbs
   */
  getCurrentBreadcrumbs(): BreadcrumbItem[] {
    return this.breadcrumbsSubject.value;
  }

  /**
   * Get current page title (last breadcrumb)
   */
  getCurrentPageTitle(): string {
    const breadcrumbs = this.breadcrumbsSubject.value;
    if (breadcrumbs.length > 0) {
      return breadcrumbs[breadcrumbs.length - 1].label;
    }
    return '';
  }

  /**
   * Manually set breadcrumbs (for custom pages)
   */
  setBreadcrumbs(breadcrumbs: BreadcrumbItem[]): void {
    this.overrideUrl = this.router.url;
    this.breadcrumbsSubject.next(this.cleanBreadcrumbList(breadcrumbs));
  }

  /**
   * Add a breadcrumb
   */
  addBreadcrumb(breadcrumb: BreadcrumbItem): void {
    const current = this.breadcrumbsSubject.value;
    const cleaned = {
      ...breadcrumb,
      label: this.cleanLabel(breadcrumb.label)
    };
    this.breadcrumbsSubject.next([...current, cleaned]);
  }

  /**
   * Remove last breadcrumb
   */
  removeLastBreadcrumb(): void {
    const current = this.breadcrumbsSubject.value;
    if (current.length > 0) {
      this.breadcrumbsSubject.next(current.slice(0, -1));
    }
  }

  /**
   * Clear all breadcrumbs
   */
  clearBreadcrumbs(): void {
    this.breadcrumbsSubject.next([]);
  }
}
