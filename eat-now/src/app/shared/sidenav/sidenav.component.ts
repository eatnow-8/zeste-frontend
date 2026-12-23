import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  OnDestroy,
  Input,
  Output,
  EventEmitter,
  HostListener,
  ChangeDetectorRef,
  ElementRef,
  ViewChild
} from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { FavoritePage, FavoritesService } from '../services/favorites.service';
import { Router, NavigationEnd, Event as RouterEvent } from '@angular/router';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { LoginService } from '../../auth/login.service';
import { FeatureService } from '../services/feature.service';
import { PlanModulesService } from '../services/plan-modules.service';
import { PreferenceService, branchIdOf } from '../../common-library/services/preference.service';
import { ClientOnboardingService } from '../../core/outlet-onboarding/services/client-onboarding.service';

interface MenuChildItem {
  title: string;
  route: string;
  icon: string;
  iconFlipX?: boolean;
}

interface MenuItem {
  title: string;
  route: string;
  icon: string;
  roles?: string[];
  /** Shown if the user holds ANY of these permissions (module or MODULE:ACTION), in addition to `roles`. */
  permissions?: string[];
  /** Never shown to these roles (e.g. owner-only billing pages hidden from platform staff). */
  hideForRoles?: string[];
  requiresBranches?: boolean;
  /** Optional module key: shown only when the hostel has switched that module on. */
  feature?: string;
  /** Shown only when the owner's plan includes at least one hostel feature. */
  needsPlanFeatures?: boolean;
  /** Plan module the backend gates (403 PLAN_UPGRADE_REQUIRED): hidden when the hostel's plan lacks it. */
  planModule?: string;
  /** Material Symbols name; used instead of `icon` when the Bootstrap set has no outlined version. */
  matIcon?: string;
  iconFlipX?: boolean;
  children?: MenuChildItem[];
}

interface MenuSection {
  title: string;
  planModule?: string;
  items: MenuItem[];
}

/**
 * Roles whose menu is decided by each item's `roles` list alone.
 * - CEO: platform admin. `hasPermission` always passes for CEO, so using permissions would
 *   show every hostel page (tenants, inventory, menu...) instead of the platform menu.
 * - SUPER_ADMIN: hostel owner. Gets the owner pages listed below.
 * - TENANT: resident. Self-service permissions (complaints, food, billing) must not open the
 *   staff pages that share those permission modules.
 * Other users (managers, staff, custom roles made by the owner) also match on `permissions`.
 */
const ROLE_ONLY_MENU_ROLES = ['CEO', 'SUPER_ADMIN', 'TENANT'];

@Component({
  selector: 'app-sidenav',
  templateUrl: './sidenav.component.html',
  styleUrls: ['./sidenav.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SidenavComponent implements OnInit, OnDestroy {
  @Input() isCollapsed = false;
  @Output() toggle = new EventEmitter<void>();

  isMobile = false;
  /** 768–1199px (iPad): the expanded sidenav overlays the page with a backdrop. */
  isTablet = false;
  selectedMenu = 'dashboard';
  expandedGroups = new Set<string>();

  /** Plan name and bed usage of the signed-in hostel (subscriptions/usage). */
  get planSummary() { return this.planModules.summary; }

  private readonly menuSections: MenuSection[] = [
    {
      title: 'CORE',
      items: [
        { title: 'NAV.CLIENTS', route: '/core/outlet-getAll', icon: 'buildings', roles: ['ADMIN', 'CEO'] },
        { title: 'NAV.ROOMS', route: '/core/rooms', icon: 'door-open', roles: ['SUPER_ADMIN'], permissions: ['PROPERTY'] },
        { title: 'NAV.TENANTS', route: '/core/tenant/management', icon: 'person-vcard', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['RESIDENTS'] },
        { title: 'NAV.ROOM_CHANGES', route: '/core/room-changes', icon: 'arrow-left-right', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['RESIDENTS'] },
        { title: 'NAV.STAYS', route: '/core/tenant/stays', icon: 'calendar-check', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['RESIDENTS'] },
        { title: 'NAV.MENU_LIST', route: '/core/menu-list', icon: 'fork-knife', matIcon: 'restaurant', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['FOOD'] },
        { title: 'NAV.ANNOUNCEMENTS', route: '/core/operations/announcements', icon: 'megaphone', iconFlipX: true, roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['ANNOUNCEMENTS'] },
        { title: 'NAV.COMPLAINTS', route: '/core/operations/complaints', icon: 'chat-left', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['COMPLAINTS'] },
        { title: 'NAV.ENQUIRIES', route: '/core/enquiries', icon: 'person-lines-fill', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['RESIDENTS'], feature: 'ENQUIRIES' },
        { title: 'NAV.VISITORS', route: '/core/visitors', icon: 'person-badge', roles: ['ADMIN', 'SUPER_ADMIN', 'PROPERTY_MANAGER', 'OPERATIONS_MANAGER', 'STAFF'], permissions: ['RESIDENTS'], feature: 'VISITORS' },
        { title: 'NAV.AGREEMENTS', route: '/core/agreements', icon: 'file-earmark-check', roles: ['ADMIN', 'SUPER_ADMIN', 'PROPERTY_MANAGER'], permissions: ['RESIDENTS'], feature: 'AGREEMENTS' },
        { title: 'NAV.STAFF_ATTENDANCE', route: '/core/staff-attendance', icon: 'calendar2-check', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['STAFF'], feature: 'STAFF_ATTENDANCE' },
        { title: 'NAV.MESS_ATTENDANCE', route: '/core/mess-attendance', icon: 'cup-hot', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['FOOD'], feature: 'MESS_ATTENDANCE' },
        { title: 'NAV.HOUSEKEEPING', route: '/core/housekeeping', icon: 'bucket', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['COMPLAINTS'], feature: 'HOUSEKEEPING' },
        { title: 'NAV.FEEDBACK', route: '/core/feedback', icon: 'star', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['RESIDENTS'], feature: 'FEEDBACK' },
        { title: 'NAV.ROOM_RULES', route: '/core/room-rules', icon: 'grid-3x2-gap', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['PROPERTY'], feature: 'ROOM_RULES' },
        { title: 'NAV.BRANCHES', route: '/core/branches-management', icon: 'diagram-3', roles: ['SUPER_ADMIN'], permissions: ['BRANCHES'], requiresBranches: true },
        { title: 'NAV.STAFF', route: '/core/staff-onboarding-getAll', icon: 'people', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['STAFF'] },
        { title: 'NAV.POLICE_VERIFICATION', route: '/core/tenant/police-verification', icon: 'shield-check', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['RESIDENTS'] },
        { title: 'NAV.REPORTS', route: '/core/reports', icon: 'file-earmark-bar-graph', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'], permissions: ['REPORTS'], planModule: 'ADVANCED_REPORTS' }
      ]
    },
    {
      title: 'FINANCE',
      items: [
        { title: 'NAV.PAYMENTS', route: '/core/finance/payments', icon: 'currency-rupee', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO', 'FINANCE_MANAGER'], permissions: ['BILLING'] },
        { title: 'NAV.EXPENSES', route: '/core/finance/expenses', icon: 'cash-coin', roles: ['SUPER_ADMIN'], permissions: ['BILLING'] },
        { title: 'NAV.SUBSCRIPTION', route: '/core/finance/subscription-packages', icon: 'box', roles: ['CEO'] },
        { title: 'NAV.PLATFORM_SUBSCRIPTIONS', route: '/core/finance/platform-subscriptions', icon: 'building-check', roles: ['CEO'], permissions: ['SUBSCRIPTION:MANAGE'] },
        // Same permission lists as the routes in finance-routing.module.ts (v2 guide: menu must match the guard).
        { title: 'NAV.BILLING_HISTORY', route: '/core/finance/subscription-billing-history', icon: 'receipt', roles: ['SUPER_ADMIN'], permissions: ['SUBSCRIPTION:VIEW', 'SUBSCRIPTION:PAY'], hideForRoles: ['CEO', 'ADMIN'] },
        { title: 'NAV.UTILITY_BILLING', route: '/core/utility-billing', icon: 'lightning-charge', roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], feature: 'UTILITY_BILLING' },
        { title: 'NAV.REMINDERS', route: '/core/reminders', icon: 'bell', roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], feature: 'REMINDERS' },
        { title: 'NAV.GST_INVOICES', route: '/core/gst-invoices', icon: 'receipt-cutoff', roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], feature: 'GST_INVOICES' },
        { title: 'NAV.FEE_LEDGER', route: '/core/finance/fee-ledger', icon: 'file-earmark-text', roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'], permissions: ['BILLING'], hideForRoles: ['CEO'] }
      ]
    },
    {
      title: 'INVENTORY',
      planModule: 'INVENTORY',
      items: [
        { title: 'NAV.DASHBOARD', route: '/core/inventory/dashboard', icon: 'grid', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] },
        { title: 'NAV.WAREHOUSE', route: '/core/inventory/warehouse', icon: 'building', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['INVENTORY'] },
        { title: 'NAV.ITEM_TYPES', route: '/core/inventory/items-categories', icon: 'tags', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['INVENTORY'] },
        { title: 'NAV.ITEMS', route: '/core/inventory/items', icon: 'archive', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['INVENTORY'] },
        { title: 'NAV.VENDOR', route: '/core/inventory/suppliers', icon: 'truck', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['PROCUREMENT'] },
        { title: 'NAV.VENDOR_MAPPING', route: '/core/inventory/vendor-mapping', icon: 'diagram-3', roles: ['ADMIN', 'SUPER_ADMIN'], permissions: ['PROCUREMENT'] },
        { title: 'NAV.STOCK_LEVEL', route: '/core/inventory/stocks', icon: 'boxes', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] },
        { title: 'NAV.OUT_OF_STOCK', route: '/core/inventory/out-of-stock', icon: 'exclamation-triangle', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] },
        {
          title: 'Orders',
          route: '',
          icon: 'cart-check',
          roles: ['ADMIN', 'SUPER_ADMIN'],
          permissions: ['PROCUREMENT'],
          children: [
            { title: 'NAV.PURCHASE_ORDERS', route: '/core/inventory/purchase-orders', icon: 'cart-check' },
            { title: 'NAV.PARTIAL_ORDERS', route: '/core/inventory/partial-orders', icon: 'file-earmark-diff' },
            { title: 'NAV.LEFTOVER_ORDERS', route: '/core/inventory/leftover-orders', icon: 'archive' }
          ]
        },
        { title: 'NAV.STOCK_MOVEMENT', route: '/core/inventory/movements', icon: 'arrow-left-right', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] },
        { title: 'NAV.STOCK_BATCHES', route: '/core/inventory/batches', icon: 'layers', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] },
        { title: 'NAV.ROOM_ASSETS', route: '/core/inventory/room-assets', icon: 'qr-code', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] },
        { title: 'NAV.REPORTS', route: '/core/inventory/reports', icon: 'bar-chart-line', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'], permissions: ['INVENTORY'] }
      ]
    },
    {
      title: 'COMMUNICATION',
      items: [
        { title: 'NAV.COMMUNICATION', route: '/communication/templates', icon: 'chat-left-dots', roles: ['ADMIN', 'CEO'], permissions: ['SETTINGS'] },
        { title: 'NAV.WEBHOOKS', route: '/communication/webhooks', icon: 'plug', roles: ['ADMIN', 'CEO'], permissions: ['SETTINGS'] },
        { title: 'NAV.DELIVERY_LOG', route: '/communication/deliveries', icon: 'send-check', roles: ['ADMIN', 'CEO'], permissions: ['SETTINGS'] }
      ]
    },
    {
      title: 'USER MANAGEMENT',
      items: [
        { title: 'NAV.USERS', route: '/access/users', icon: 'person-gear', roles: ['CEO', 'SUPER_ADMIN'], permissions: ['USERS'] },
        { title: 'NAV.ROLES', route: '/access/roles', icon: 'shield-check', roles: ['CEO', 'SUPER_ADMIN'], permissions: ['USERS'] }
      ]
    },
    {
      title: 'TENANT',
      items: [
        { title: 'NAV.ANNOUNCEMENTS', route: '/core/tenant/announcements', icon: 'megaphone', iconFlipX: true, roles: ['TENANT'] },
        { title: 'NAV.COMPLAINTS', route: '/core/tenant/complaints', icon: 'chat-left', roles: ['TENANT'] },
        { title: 'NAV.PAY_RENT', route: '/core/tenant/pay-rent', icon: 'wallet2', roles: ['TENANT'] },
        { title: 'NAV.MENU', route: '/core/tenant/menu', icon: 'egg-fried', roles: ['TENANT'] },
        { title: 'NAV.MY_ROOM_CHANGE', route: '/core/tenant/room-change', icon: 'arrow-left-right', roles: ['TENANT'] },
        { title: 'NAV.MY_VISITORS', route: '/core/tenant/visitors', icon: 'person-badge', roles: ['TENANT'], feature: 'VISITORS' },
        { title: 'NAV.MY_MEALS', route: '/core/tenant/mess', icon: 'cup-hot', roles: ['TENANT'], feature: 'MESS_ATTENDANCE' },
        { title: 'NAV.MY_FEEDBACK', route: '/core/tenant/feedback', icon: 'star', roles: ['TENANT'], feature: 'FEEDBACK' },
        { title: 'NAV.MY_AGREEMENTS', route: '/core/tenant/agreements', icon: 'file-earmark-text', roles: ['TENANT'], feature: 'AGREEMENTS' }
      ]
    },
    {
      title: 'OVERVIEW',
      items: [
        { title: 'NAV.VENDOR_DASHBOARD', route: '/core/inventory/vendor-dashboard', icon: 'grid', roles: ['VENDOR'] }
      ]
    },
    {
      title: 'VENDOR PORTAL',
      items: [
        {
          title: 'Orders',
          route: '',
          icon: 'cart-check',
          roles: ['VENDOR'],
          children: [
            { title: 'NAV.VENDOR_MY_ORDERS', route: '/core/inventory/vendor-orders', icon: 'cart-check' },
            { title: 'NAV.VENDOR_PARTIAL_ORDERS', route: '/core/inventory/vendor-partial-orders', icon: 'file-earmark-diff' }
          ]
        }
      ]
    },
    {
      title: 'CONFIGURATION',
      items: [
        { title: 'NAV.HOSTEL_DETAILS', route: '/core/hostel-details', icon: 'building-gear', roles: ['SUPER_ADMIN'] },
        { title: 'NAV.HOSTEL_FEATURES', route: '/core/hostel-features', icon: 'toggles', roles: ['SUPER_ADMIN'], needsPlanFeatures: true },
        { title: 'NAV.PRODUCT_CONFIG', route: '/features/config/product-config', icon: 'gear', roles: ['SUPER_ADMIN'], permissions: ['PROPERTY', 'COMPLAINTS'] },
        { title: 'NAV.PAYMENT_CONFIG', route: '/features/config/payment-config', icon: 'credit-card', roles: ['SUPER_ADMIN', 'CEO'], permissions: ['SETTINGS'] },
        { title: 'NAV.WHATSAPP_CONFIG', route: '/features/config/whatsapp-config', icon: 'whatsapp', roles: ['CEO'], permissions: ['SETTINGS'] },
        { title: 'NAV.PROMOTIONS', route: '/features/promotions', icon: 'megaphone', roles: ['CEO'] },
        { title: 'NAV.BUSINESS_ACKNOWLEDGEMENT', route: '/features/config/business-acknowledgement', icon: 'file-earmark-text', roles: ['CEO'] },
        { title: 'NAV.SYSTEM_CONFIG', route: '/features/config/system-config', icon: 'sliders', roles: ['CEO'] },
        { title: 'NAV.AUDIT_LOGS', route: '/core/audit-log', icon: 'journal-text', roles: ['SUPER_ADMIN', 'ADMIN', 'CEO'] }
      ]
    }
  ];

  public visibleSections: MenuSection[] = [];

  /** Menu search: text typed in the sidenav search box, and the sections that match it. */
  searchTerm = '';
  displaySections: MenuSection[] = [];
  @ViewChild('menuSearchInput') menuSearchInput?: ElementRef<HTMLInputElement>;

  /** Starred page routes, in the order they were starred; saved per user in localStorage. */
  private favoriteSet = new Set<string>();

  get logoSrc(): string {
    return 'assets/Images/onehostel-logo.svg';
  }

  private readonly MOBILE_BREAKPOINT = 768;
  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private loginService: LoginService,
    private preferenceService: PreferenceService,
    private onboardingService: ClientOnboardingService,
    private cdr: ChangeDetectorRef,
    private translate: TranslateService,
    private favoritesService: FavoritesService,
    private featureService: FeatureService,
    private planModules: PlanModulesService
  ) { }

  ngOnInit(): void {
    this.checkScreenSize();
    this.fetchBranchPermissionAndCalculateMenu();
    this.updateActiveMenu(this.router.url);
    this.subscribeToRouterEvents();

    this.favoritesService.favorites$
      .pipe(takeUntil(this.destroy$))
      .subscribe(favorites => this.onFavoritesChanged(favorites));

    // Menu items of optional modules appear or vanish as the hostel's switches load or change.
    this.featureService.enabled$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => { this.calculateVisibleMenu(); this.cdr.markForCheck(); });

    this.planModules.modules$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => { this.calculateVisibleMenu(); this.cdr.markForCheck(); });

    this.loginService.authState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.loginService.isUserLoggedIn()) {
          this.featureService.load().subscribe({ error: () => undefined });
          this.planModules.load().subscribe();
        } else {
          this.planModules.clear();
        }
        this.fetchBranchPermissionAndCalculateMenu();
        this.cdr.markForCheck();
      });
  }

  /** Fired after the "has branches" switch is saved, so the menu and the branch switcher update without a re-login. */
  @HostListener('window:branchConfigChanged')
  onBranchConfigChanged(): void {
    this.fetchBranchPermissionAndCalculateMenu();
  }

  private fetchBranchPermissionAndCalculateMenu(): void {
    this.calculateVisibleMenu();
    if (!this.loginService.hasPermission('BRANCHES', 'VIEW')) return;

    this.onboardingService.getMyOnboarding()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.success && res.data && res.data.records && res.data.records.length > 0) {
            const myOnboarding = res.data.records[0];
            const hasBranch = !!myOnboarding.doYouHaveBranch;
            sessionStorage.setItem('zeste_do_you_have_branch', hasBranch ? 'true' : 'false');
            this.calculateVisibleMenu(hasBranch);
            this.cdr.markForCheck();
          }
        },
        error: (err) => {
          console.warn('Error fetching onboarding status for sidenav:', err);
        }
      });
  }

  private calculateVisibleMenu(hasBranchesOverride?: boolean): void {
    this.favoritesService.reload(); // the logged-in user may have changed
    const userRoles = this.loginService.getUserRoles().map(r => r.replace('ROLE_', '').toUpperCase());
    const storedVal = sessionStorage.getItem('zeste_do_you_have_branch');
    const hasBranches = hasBranchesOverride !== undefined 
      ? hasBranchesOverride 
      : (storedVal !== null ? storedVal === 'true' : this.preferenceService.isParentAccount());

    // Looking at one branch: a branch has no branches of its own.
    const viewingBranch = !!branchIdOf(this.preferenceService.getPreferenceConfig().preferenceValue);
    const roleOnly = userRoles.some(role => ROLE_ONLY_MENU_ROLES.includes(role));

    this.visibleSections = this.menuSections.map(section => {
      const filteredItems = section.items.map(item => ({ ...item })).filter(item => {
        const restricted = !!item.roles || !!item.permissions;
        const hasRoleAccess = !restricted
          || (item.roles || []).some(role => userRoles.includes(role))
          || (!roleOnly && (item.permissions || []).some(p => {
            const [module, action] = p.split(':');
            return this.loginService.hasPermission(module, action);
          }));
        const hasBranchAccess = !item.requiresBranches || (hasBranches && !viewingBranch);
        const hidden = (item.hideForRoles || []).some(role => userRoles.includes(role));
        const featureOn = (!item.feature || this.featureService.isEnabled(item.feature))
          && (!item.needsPlanFeatures || this.featureService.planHasFeatures);
        const planOn = !(item.planModule ?? section.planModule) || this.planModules.has((item.planModule ?? section.planModule)!);
        return hasRoleAccess && hasBranchAccess && !hidden && featureOn && planOn;
      });

      return {
        ...section,
        items: filteredItems
      };
    }).filter(section => section.items.length > 0);
    this.favoritesService.refreshDetails(this.menuPages());
    this.applyMenuSearch();
  }

  // ===== Menu search =====

  /** Residents land on their own home page; everyone else on the dashboard. */
  get homeRoute(): string {
    return this.hasRole('TENANT') ? '/core/tenant/home' : '/core/dashboard';
  }

  get homeLabel(): string {
    return this.hasRole('TENANT') ? 'NAV.HOME' : 'NAV.DASHBOARD';
  }

  /** Shows the dashboard link while searching only if it matches. */
  get dashboardMatchesSearch(): boolean {
    return !this.searchTerm || this.matches(this.translate.instant(this.homeLabel));
  }

  get hasSearchResults(): boolean {
    return this.displaySections.length > 0 || (!this.hasRole('VENDOR') && !!this.searchTerm && this.dashboardMatchesSearch);
  }

  onMenuSearch(term: string): void {
    this.searchTerm = term;
    this.applyMenuSearch();
    this.cdr.markForCheck();
  }

  clearMenuSearch(): void {
    this.onMenuSearch('');
    this.menuSearchInput?.nativeElement.focus();
  }

  /** Collapsed rail: open the sidenav and put the cursor in the search box. */
  openMenuSearch(): void {
    if (this.isCollapsed) {
      this.toggleSidenav();
    }
    setTimeout(() => this.menuSearchInput?.nativeElement.focus());
  }

  /** Enter in the search box opens the first matching page. */
  openFirstMatch(): void {
    if (!this.searchTerm) {
      return;
    }
    if (!this.hasRole('VENDOR') && this.dashboardMatchesSearch) {
      this.navigateTo(this.homeRoute);
    } else {
      const first = this.displaySections[0]?.items[0];
      const route = first?.children?.length ? first.children[0].route : first?.route;
      if (!route) {
        return;
      }
      this.navigateTo(route);
    }
    this.onMenuSearch('');
  }

  /** A section title match keeps the whole section; otherwise only matching items (and matching children). */
  private applyMenuSearch(): void {
    const term = this.searchTerm.trim();
    if (!term) {
      this.displaySections = this.visibleSections;
      return;
    }
    this.displaySections = this.visibleSections
      .map(section => {
        if (this.matches(section.title)) {
          return section;
        }
        const items = section.items
          .map(item => {
            if (this.matches(this.translate.instant(item.title))) {
              return item;
            }
            const children = (item.children || []).filter(c => this.matches(this.translate.instant(c.title)));
            return children.length ? { ...item, children } : null;
          })
          .filter((item): item is MenuItem => item !== null);
        return { ...section, items };
      })
      .filter(section => section.items.length > 0);
  }

  // ===== Favorites (shared with the header "Favorites" card through FavoritesService) =====

  isFavorite(route: string): boolean {
    return this.favoriteSet.has(route);
  }

  /** Star / unstar a page. Stops the click so the row does not also navigate. */
  toggleFavorite(route: string, event?: Event): void {
    event?.stopPropagation();
    event?.preventDefault();
    const page = this.menuPages().get(route);
    if (page) {
      this.favoritesService.toggle(page);
    } else {
      this.favoritesService.remove(route);
    }
  }

  /** Called whenever the shared favorites list changes (here or in the header card). */
  private onFavoritesChanged(favorites: FavoritePage[]): void {
    this.favoriteSet = new Set(favorites.map(f => f.route));
    this.cdr.markForCheck();
  }

  /** Every page link the user can see (top-level items and group children), keyed by route. */
  private menuPages(): Map<string, MenuChildItem> {
    const pages = new Map<string, MenuChildItem>();
    for (const section of this.visibleSections) {
      for (const item of section.items) {
        if (item.children?.length) {
          item.children.forEach(child => pages.set(child.route, child));
        } else {
          pages.set(item.route, { title: item.title, route: item.route, icon: item.icon, iconFlipX: item.iconFlipX });
        }
      }
    }
    return pages;
  }

  private matches(text: string): boolean {
    return (text || '').toLowerCase().includes(this.searchTerm.trim().toLowerCase());
  }

  hasRole(role: string): boolean {
    return this.loginService.getUserRoles()
      .map(r => r.replace('ROLE_', '').toUpperCase())
      .includes(role.toUpperCase());
  }

  /** Every section folds. Only Core, or a role's first section (vendor, resident), starts open. */
  /** Sections the user flipped from their default; kept in localStorage so a refresh leaves the menu as it was. */
  private readonly flippedSections = new Set<string>(this.readFlipped());

  private readFlipped(): string[] {
    try { return JSON.parse(localStorage.getItem('onehostel_nav_flipped') ?? '[]'); } catch { return []; }
  }

  isSectionCollapsible(section: MenuSection): boolean {
    return section.items.length > 0;
  }

  /** Search and the icon rail show everything. */
  isSectionOpen(section: MenuSection): boolean {
    if (!this.isSectionCollapsible(section) || !!this.searchTerm || (this.isCollapsed && !this.isMobile)) return true;
    const openByDefault = section.title === 'CORE' || section === this.visibleSections[0];
    return openByDefault !== this.flippedSections.has(section.title);
  }

  sectionCount(section: MenuSection): number {
    return section.items.length;
  }

  toggleSection(section: MenuSection): void {
    if (!this.isSectionCollapsible(section)) return;
    if (!this.flippedSections.delete(section.title)) this.flippedSections.add(section.title);
    localStorage.setItem('onehostel_nav_flipped', JSON.stringify([...this.flippedSections]));
    this.cdr.markForCheck();
  }

  toggleGroup(key: string): void {
    if (this.isCollapsed && !this.isMobile) {
      this.isCollapsed = false;
      this.toggle.emit();
    }
    if (this.expandedGroups.has(key)) {
      this.expandedGroups.delete(key);
    } else {
      this.expandedGroups.add(key);
    }
    this.cdr.markForCheck();
  }

  isGroupActive(item: MenuItem): boolean {
    return !!item.children?.some(child => this.isRouteActive(child.route));
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener('window:resize')
  onResize(): void {
    const wasMobile = this.isMobile;
    this.checkScreenSize();
    if (this.isMobile && !wasMobile && !this.isCollapsed) {
      this.isCollapsed = true;
      this.toggle.emit();
    }
    this.cdr.markForCheck();
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if ((this.isMobile || this.isTablet) && !this.isCollapsed) {
      this.toggleSidenav();
    }
  }

  private checkScreenSize(): void {
    const width = window.innerWidth;
    this.isMobile = width < this.MOBILE_BREAKPOINT;
    this.isTablet = width >= this.MOBILE_BREAKPOINT && width < 1200;
    if (this.isMobile) {
      this.isCollapsed = true;
    }
  }

  private subscribeToRouterEvents(): void {
    this.router.events
      .pipe(
        filter(
          (event: RouterEvent): event is NavigationEnd =>
            event instanceof NavigationEnd
        ),
        takeUntil(this.destroy$)
      )
      .subscribe((event) => {
        this.updateActiveMenu(event.urlAfterRedirects);
        this.cdr.markForCheck();
      });
  }

  private updateActiveMenu(url: string): void {
    if (this.isDashboardUrl(url)) {
      this.selectedMenu = 'dashboard';
      return;
    }
    const urlPath = url.split('?')[0];
    for (const section of this.visibleSections) {
      for (const item of section.items) {
        if (item.children?.length) {
          const activeChild = item.children.find(child => urlPath.includes(child.route.split('|')[0]));
          if (activeChild) {
            this.expandedGroups.add(item.title);
            this.selectedMenu = activeChild.route;
            return;
          }
          continue;
        }
        const itemPath = item.route.split('|')[0];
        if (urlPath.includes(itemPath)) {
          this.selectedMenu = item.route;
          return;
        }
      }
    }
  }

  private isDashboardUrl(url: string): boolean {
    return (
      url.includes('/core/dashboard') ||
      url.includes('/core/tenant/home') ||
      url === '/core' ||
      url === '/' ||
      url === '/dashboard'
    );
  }

  toggleSidenav(): void {
    this.isCollapsed = !this.isCollapsed;
    this.toggle.emit();
    this.cdr.markForCheck();
  }

  /** Plain click navigates in-app; ctrl/cmd/shift/middle click keeps the browser's open-in-new-tab. */
  onLinkClick(event: MouseEvent, route: string): void {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    this.navigateTo(route);
  }

  navigateTo(route: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    const sepIdx = route.indexOf('|');
    if (sepIdx !== -1) {
      const path = route.substring(0, sepIdx);
      const queryParams: Record<string, string> = {};
      route.substring(sepIdx + 1).split('&').forEach(p => {
        const eqIdx = p.indexOf('=');
        if (eqIdx !== -1) {
          queryParams[p.substring(0, eqIdx)] = p.substring(eqIdx + 1);
        }
      });
      this.router.navigate([path], { queryParams, onSameUrlNavigation: 'reload' });
    } else {
      // 'reload' still emits NavigationEnd when the page is already open, so a screen
      // can refresh its data when its menu item is clicked again (e.g. Rooms).
      this.router.navigate([route], { onSameUrlNavigation: 'reload' });
    }
    this.selectedMenu = route;
    if (this.isMobile) {
      this.isCollapsed = true;
      this.toggle.emit();
    }
    this.cdr.markForCheck();
  }

  isRouteActive(route: string): boolean {
    const path = route.split('|')[0];
    return this.router.isActive(path, {
      paths: 'exact',
      queryParams: 'ignored',
      fragment: 'ignored',
      matrixParams: 'ignored'
    });
  }

  trackBySectionTitle(_index: number, section: MenuSection): string {
    return section.title;
  }

  trackByRoute(_index: number, item: MenuItem): string {
    return item.title + item.route;
  }
}
