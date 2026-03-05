import { Injectable } from '@angular/core';
import { Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { filter, distinctUntilChanged, startWith } from 'rxjs/operators';
import { BreadcrumbItem } from '../../common-library/breadcrumb.model';

@Injectable({
  providedIn: 'root'
})
export class BreadcrumbService {
  private breadcrumbsSubject = new BehaviorSubject<BreadcrumbItem[]>([]);

  readonly breadcrumbs: Observable<BreadcrumbItem[]> = this.breadcrumbsSubject.asObservable();

  constructor(
    private router: Router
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
      .subscribe(() => {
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
            icon
          });
        }
      }

      this.createBreadcrumbs(child, nextUrl, breadcrumbs);
    }
  }

  /**
   * Universal label cleaner to ensure pixel-perfect text
   */
  private cleanLabel(label: any): string {
    if (!label) return '';
    let str = String(label);

    // 1. STRONGLY REMOVE ALL SLASHES (Nuclear Pass)
    // We use a regex that matches ANY slash and replaces it with a space
    str = str.replace(/[\/\\]+/g, ' ');

    // 2. Remove any remaining isolated slashes just in case
    while (str.includes('/') || str.includes('\\')) {
      str = str.replace('/', ' ').replace('\\', ' ');
    }

    // 3. Normalize whitespace (remove duplicates, leading, and trailing)
    const segments = str.trim().split(/\s+/).filter(s => !!s);

    if (segments.length === 0) return '';

    // 4. Force proper casing and final character check
    return segments
      .map(seg => {
        // Final guard against hidden slashes in segments
        const pure = seg.replace(/[^a-zA-Z0-9\s-]/g, (match) => (match === '/' || match === '\\' ? '' : match));
        if (!pure) return '';
        return pure.charAt(0).toUpperCase() + pure.slice(1).toLowerCase();
      })
      .filter(s => !!s)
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
