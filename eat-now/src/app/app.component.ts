import { ChangeDetectionStrategy, Component, OnInit, OnDestroy, HostListener, ChangeDetectorRef } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { ApiService } from './common-library/services/api.service';
import { LoginService } from './auth/login.service';
import { ThemeService } from './shared/services/theme.service';
import { AppConfigService, isVersionHigher } from './shared/services/app-config.service';
import { APP_VERSION } from './common-library/constants/app-version';
import { LayoutService } from './shared/services/layout.service';

import { TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'oneHostel';

  deferredPrompt: any;
  showInstallButton = false;

  @HostListener('window:beforeinstallprompt', ['$event'])
  onBeforeInstallPrompt(e: any) {
    e.preventDefault();
    this.deferredPrompt = e;
    this.showInstallButton = true;
  }

  installApp() {
    if (this.deferredPrompt) {
      this.deferredPrompt.prompt();
      this.deferredPrompt.userChoice.then((choiceResult: any) => {
        if (choiceResult.outcome === 'accepted') {
          this.snackbar.open('App installed successfully!', 'Close', { duration: 3000 });
        }
        this.deferredPrompt = null;
        this.showInstallButton = false;
      });
    }
  }

  // Layout flags (calculated for reactivity)
  showMainLayout = false;
  isTenantView = false;
  isAuthPage = false;
  sidebarCollapsed = false;

  // Auth state
  public isAuthenticated: boolean = false;

  // User info
  loggedInUser = '';
  userName = '';

  // Screen size flags
  isMobile = false;
  isTablet = false;

  private readonly MOBILE_BREAKPOINT = 768;
  // Below this width the expanded sidenav overlays the page (iPad portrait and landscape).
  private readonly TABLET_BREAKPOINT = 1200;

  private destroy$ = new Subject<void>();

  // Mobile UI States
  public isHeaderHidden = false;
  public isNavHidden = false;
  private lastScrollTop = 0;

  constructor(
    public loginService: LoginService,
    private router: Router,
    public snackbar: MatSnackBar,
    public postService: ApiService,
    private theme: ThemeService,
    public layout: LayoutService,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef,
    public appConfig: AppConfigService
  ) {
    // Internationalization Init
    this.translate.addLangs(['en', 'hi']);
    this.translate.setDefaultLang('en');

    const savedLang = localStorage.getItem('app-lang');
    if (savedLang) {
      this.translate.use(savedLang);
    } else {
      // No choice yet: use the platform default language when the app ships it.
      const def = this.appConfig.config.defaultLanguageCode;
      this.translate.use(def && this.translate.getLangs().includes(def) ? def : 'en');
    }

    // Eagerly initialize state for stable layout on refresh
    this.isAuthenticated = this.loginService.isUserLoggedIn();
    this.updateLayoutFlags();
    this.setupScrollListener();
  }

  // Platform config gates
  readonly appVersion = APP_VERSION;
  maintenanceChecking = false;

  /** Maintenance blocks every signed-in user except the CEO (who must still be able to sign in and fix it). */
  get maintenanceBlocked(): boolean {
    return !!this.appConfig.config.maintenance.enabled && this.isAuthenticated && !this.loginService.hasAnyRole(['CEO']);
  }

  get updateAvailable(): boolean {
    return isVersionHigher(this.appConfig.config.release.minVersionPwa, APP_VERSION);
  }

  /** Promo banners: tenant and owner shells only (the service additionally refuses the CEO). */
  get promoEnabled(): boolean {
    return this.showMainLayout && !this.loginService.hasAnyRole(['CEO']);
  }

  async retryConfig(): Promise<void> {
    this.maintenanceChecking = true;
    this.cdr.markForCheck();
    await this.appConfig.refresh();
    this.maintenanceChecking = false;
    this.cdr.markForCheck();
  }

  reload(): void {
    window.location.reload();
  }

  private setupScrollListener(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', () => {
        if (!this.isMobile) return;

        const st = window.pageYOffset || document.documentElement.scrollTop;
        if (Math.abs(this.lastScrollTop - st) <= 5) return;

        if (st > this.lastScrollTop && st > 100) {
          // Scroll Down - Hide
          this.isHeaderHidden = true;
          this.isNavHidden = true;
        } else {
          // Scroll Up - Show
          this.isHeaderHidden = false;
          this.isNavHidden = false;
        }
        this.lastScrollTop = st <= 0 ? 0 : st;
        this.cdr.detectChanges();
      }, { passive: true });
    }
  }

  ngOnInit(): void {
    this.appConfig.config$.pipe(takeUntil(this.destroy$)).subscribe(() => this.cdr.markForCheck());
    this.initializeAuth();           // Setup reactive auth listener
    this.initializeUser();
    this.initializeTheme();
    this.checkScreenSize();          // Sets initial sidebarCollapsed
    this.subscribeToLayoutChanges(); // Sync from LayoutService
    this.subscribeToRouteChanges();  // Listen for navigation
    this.updateLayoutFlags();        // Initial calculation
    this.updateLayoutClasses();      // Sync body classes
  }

  private initializeAuth(): void {
    // Subscribe to auth state changes for real-time reactivity
    this.loginService.authState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isLoggedIn => {
        this.isAuthenticated = isLoggedIn;

        if (!isLoggedIn) {
          // Immediately hide layout on logout/session expiry — no flash before redirect
          this.showMainLayout = false;
          this.cdr.detectChanges();
        }

        // Small delay to ensure router URL is settled before recalculating flags
        setTimeout(() => {
          this.updateLayoutFlags();
          this.cdr.detectChanges();
        }, 50);

        const url = this.router.url;
        const isLandingPage = url === '/' || url === '' || url.includes('landing-page');

        if (!isLoggedIn && !this.router.url.includes('/auth/') && !isLandingPage) {
          this.router.navigate(['/auth/login']);
        }
      });
  }

  private updateLayoutFlags(currentUrl?: string): void {
    // Priority: Explicit URL argument, Real router URL, then fallback to window.location.pathname
    const url = currentUrl || (this.router.url && this.router.url !== '/'
      ? this.router.url
      : window.location.pathname);

    this.isAuthPage = url.includes('/auth/');
    // management and stays are owner screens under /core/tenant; they keep the full header, breadcrumb and sidenav layout.
    this.isTenantView = url.includes('/core/tenant/') && !/\/core\/tenant\/(management|stays)/.test(url);

    const isLandingPage = url === '/' || url === '/auth' || url === '' || url.includes('/landing-page');

    // Explicitly re-check session for stable flag state on refresh
    const loggedIn = this.loginService.isUserLoggedIn();
    this.isAuthenticated = loggedIn;
    this.showMainLayout = loggedIn && !this.isAuthPage && !isLandingPage;

    // Apply no-scroll to body for auth pages
    this.updateBodyScrollState();
  }

  private updateBodyScrollState(): void {
    const body = document.body;
    const url = this.router.url;
    // Allow scrolling on landing-page even if it's in /auth/
    const isLandingPage = url.includes('/landing-page') || (url === '/auth' || url === '/' || url === '');

    if (this.isAuthPage && !isLandingPage) {
      body.style.overflow = 'hidden';
      // 100vh is taller than the visible area on phones (browser toolbars); the second line wins where dvh is supported.
      body.style.height = '100vh';
      body.style.height = '100dvh';
    } else {
      body.style.overflow = '';
      body.style.height = '';
    }
  }


  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener('window:resize')
  onResize(): void {
    this.checkScreenSize();
  }

  // -------- init helpers --------
  private initializeUser(): void {
    this.loggedInUser =
      sessionStorage.getItem('loggedInUser') || 'eatnow@gmail.com';
    this.userName = this.formatUserName(this.loggedInUser);
  }

  private initializeTheme(): void {
    this.theme.init();
  }

  private formatUserName(email: string): string {
    if (!email) return '';
    const namePart = email.split('@')[0];
    return namePart
      .replace(/[._]/g, ' ')
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  // -------- responsive layout: MOBILE/TABLET/DESKTOP --------
  /**
   * Rules:
   * - MOBILE  (< 768):  sidenav collapsed (overlay)
   * - TABLET  (768–1199): sidenav collapsed (icon rail); expanding it overlays the page
   * - DESKTOP (>= 1200): sidenav expanded
   */
  private checkScreenSize(): void {
    const width = window.innerWidth;

    this.isMobile = width < this.MOBILE_BREAKPOINT;
    this.isTablet =
      width >= this.MOBILE_BREAKPOINT && width < this.TABLET_BREAKPOINT;

    const shouldBeCollapsed = this.isMobile || this.isTablet;

    if (shouldBeCollapsed !== this.sidebarCollapsed) {
      this.sidebarCollapsed = shouldBeCollapsed;
      this.layout.setCollapsed(this.sidebarCollapsed);
      this.updateLayoutClasses();
    }
  }

  /** Add/remove classes on <body> so header can align with sidenav */
  private updateLayoutClasses(): void {
    const body = document.body;
    body.classList.toggle('nav-collapsed', this.sidebarCollapsed);
    body.classList.toggle('nav-expanded', !this.sidebarCollapsed);
  }

  // -------- subscriptions --------
  private subscribeToLayoutChanges(): void {
    this.layout.collapsed$
      .pipe(takeUntil(this.destroy$))
      .subscribe(collapsed => {
        this.sidebarCollapsed = collapsed;
        this.updateLayoutClasses();
      });
  }

  private subscribeToRouteChanges(): void {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event) => {
        // Use the actual post-redirect URL for accurate layout flags
        this.updateLayoutFlags(event.urlAfterRedirects);
        this.cdr.detectChanges(); // Safe to update view here after navigation

        // Auto-close the overlay sidenav (mobile and tablet) after navigation
        if ((this.isMobile || this.isTablet) && !this.sidebarCollapsed) {
          this.sidebarCollapsed = true;
          this.layout.setCollapsed(true);
          this.updateLayoutClasses();
        }
      });
  }

  // -------- sidebar API for children --------
  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    this.layout.setCollapsed(this.sidebarCollapsed);
    this.updateLayoutClasses();
  }

  onSidebarToggle(): void {
    this.toggleSidebar();
  }

  // -------- navigation helpers --------
  logout(): void {
    // Revoke the token on the server, then clear the local session
    this.loginService.logoutEverywhere();
    this.snackbar.open('Logged out successfully', 'Close', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }

  psdChange(): void {
    this.router.navigate(['/core/change-password']);
  }

  goToProfile(): void {
    this.router.navigate([this.isTenantView ? '/core/tenant/profile' : '/core/user-profile']);
  }

  navigateTo(route: string): void {
    if (route) {
      this.router.navigate([route]);
    }
  }

  // isAuthenticated is now a property updated via subscription
}