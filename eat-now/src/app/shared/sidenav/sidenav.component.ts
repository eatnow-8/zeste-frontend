import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  OnDestroy,
  Input,
  Output,
  EventEmitter,
  HostListener,
  ElementRef,
  Renderer2
} from '@angular/core';
import { Router, NavigationEnd, Event as RouterEvent } from '@angular/router';
import { Subject } from 'rxjs';
import { filter, takeUntil } from 'rxjs/operators';
import { LoginService } from '../../auth/login.service';
import { PreferenceService } from '../../common-library/services/preference.service';

interface MenuItem {
  title: string;
  route: string;
  icon?: string;
  roles?: string[];
  requiresBranches?: boolean;
}

interface MenuGroup {
  key: string;
  title: string;
  icon: string;
  items: MenuItem[];
  expanded?: boolean;
  roles?: string[];
}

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
  isTablet = false;
  selectedMenu = 'dashboard';
  openedGroup: string | null = null;
  floatingCardTop = 80;

  get logoSrc(): string {
    return this.isCollapsed && !this.isMobile
      ? 'assets/icons/onehostel-icon.svg'
      : 'assets/Images/onehostel-logo.svg';
  }

  private readonly MOBILE_BREAKPOINT = 768;
  private readonly TABLET_BREAKPOINT = 1024;
  private destroy$ = new Subject<void>();

  // Full menu structure with role definitions
  // CEO sees: dashboard, onboarding (clients+staff), payments, iam, subscription, communication, audit logs, system config, payment config
  // SUPER_ADMIN sees: dashboard, onboarding (staff + branches if isParentAccount), tenants, payments, expenses, complaints, menu, inventory, tenants_alt, announcements, product config, payment config
  private readonly collapsibleGroups: MenuGroup[] = [
    {
      key: 'tenants',
      title: 'NAV.TENANTS',
      icon: 'people',
      roles: ['ADMIN', 'SUPER_ADMIN', 'PROPERTY_MANAGER'],
      items: [
        { title: 'NAV.TENANTS', route: '/core/tenant/management' }
      ]
    },
    {
      key: 'payments',
      title: 'NAV.PAYMENTS',
      icon: 'credit-card',
      roles: ['ADMIN', 'SUPER_ADMIN', 'CEO', 'FINANCE_MANAGER'],
      items: [
        { title: 'NAV.PAYMENTS', route: '/core/finance/payments' },
        { title: 'NAV.FEE_LEDGER', route: '/core/finance/fee-ledger' }
      ]
    },
    {
      key: 'complaints',
      title: 'NAV.COMPLAINTS',
      icon: 'chat-square-dots',
      roles: ['ADMIN', 'SUPER_ADMIN', 'OPERATIONS_MANAGER', 'STAFF'],
      items: [
        { title: 'NAV.COMPLAINTS', route: '/core/operations/complaints' }
      ]
    },
    {
      key: 'expenses',
      title: 'NAV.EXPENSES',
      icon: 'receipt',
      roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER'],
      items: [
        { title: 'NAV.EXPENSES', route: '/core/finance/expenses' }
      ]
    },
    {
      key: 'menu',
      title: 'NAV.MENU',
      icon: 'basket',
      roles: ['ADMIN', 'SUPER_ADMIN', 'KITCHEN_MANAGER'],
      items: [
        { title: 'NAV.MENU_LIST', route: '/core/menu-list' },
        { title: 'NAV.MENU_CONFIG', route: '/core/menu' }
      ]
    },
    {
      key: 'inventory',
      title: 'NAV.INVENTORY',
      icon: 'box-seam',
      roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'],
      items: [
        { title: 'NAV.DASHBOARD', route: '/core/inventory/dashboard' },
        { title: 'NAV.UNITS', route: '/core/inventory/units' },
        { title: 'NAV.ITEMS_CATEGORIES', route: '/core/inventory/items-categories' },
        { title: 'NAV.INVENTORY_ITEMS', route: '/core/inventory/items' },
        { title: 'NAV.INVENTORY_STOCKS', route: '/core/inventory/stocks' },
        { title: 'NAV.INVENTORY_MOVEMENTS', route: '/core/inventory/movements' },
        { title: 'NAV.PURCHASE_ORDERS', route: '/core/inventory/purchase-orders' },
        { title: 'NAV.SUPPLIERS', route: '/core/inventory/suppliers' },
        { title: 'NAV.REPORTS', route: '/core/inventory/reports' },
        { title: 'NAV.SETTINGS', route: '/core/inventory/settings' }
      ]
    },
    {
      key: 'onboarding',
      title: 'NAV.ONBOARDING',
      icon: 'shield-lock',
      roles: ['SUPER_ADMIN', 'CEO'],
      items: [
        { title: 'NAV.CLIENTS', route: '/core/outlet-getAll', roles: ['CEO', 'SUPER_ADMIN'] },
        { title: 'NAV.STAFF', route: '/core/staff-onboarding-getAll' },
        { title: 'NAV.BRANCHES', route: '/core/branches-management', roles: ['SUPER_ADMIN'], requiresBranches: true }
      ]
    },
    {
      key: 'subscription',
      title: 'NAV.SUBSCRIPTION',
      icon: 'calendar-check',
      roles: ['ADMIN', 'CEO'],
      items: [
        { title: 'NAV.MY_SUBSCRIPTION', route: '/core/finance/subscription-packages' },
        { title: 'NAV.BILLING_HISTORY', route: '/core/finance/subscription-billing-history' }
      ]
    },
    {
      key: 'iam',
      title: 'NAV.IAM',
      icon: 'person-badge',
      roles: ['CEO'],
      items: [
        { title: 'NAV.USERS', route: '/uam/users' },
        { title: 'NAV.ROLES', route: '/uam/roles' },
      ]
    },
    {
      key: 'communication',
      title: 'NAV.COMMUNICATION',
      icon: 'chat-dots',
      roles: ['ADMIN', 'CEO'],
      items: [
        { title: 'NAV.TEMPLATES', route: '/communication/templates' }
      ]
    },
    {
      key: 'tenants_alt',
      title: 'NAV.TENANTS_PORTAL',
      icon: 'people',
      roles: ['TENANT', 'ADMIN', 'SUPER_ADMIN'],
      items: [
        { title: 'NAV.ANNOUNCEMENTS', route: '/core/tenant/announcements' },
        { title: 'NAV.COMPLAINTS', route: '/core/tenant/complaints' },
        { title: 'NAV.MENU', route: '/core/tenant/menu' },
        { title: 'NAV.PAY_RENT', route: '/core/tenant/pay-rent' }
      ]
    }
  ];

  private readonly settingsGroups: MenuGroup[] = [
    {
      key: 'config',
      title: 'NAV.CONFIG',
      icon: 'gear',
      roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'],
      items: [
        { title: 'NAV.PRODUCT_CONFIG', route: '/features/config/product-config', roles: ['SUPER_ADMIN', 'ADMIN'] },
        { title: 'NAV.SYSTEM_CONFIG', route: '/features/config/system-config', roles: ['CEO', 'ADMIN'] },
        { title: 'NAV.PAYMENT_CONFIG', route: '/features/config/payment-config' }
      ]
    }
  ];

  // Calculated visible menu groups for template
  public visibleCollapsibleGroups: MenuGroup[] = [];
  public visibleSettingsGroups: MenuGroup[] = [];

  constructor(
    private router: Router,
    private elementRef: ElementRef,
    private renderer: Renderer2,
    private loginService: LoginService,
    private preferenceService: PreferenceService
  ) { }

  ngOnInit(): void {
    this.checkScreenSize();
    this.calculateVisibleMenu();
    this.updateActiveMenu(this.router.url);
    this.subscribeToRouterEvents();
  }

  private calculateVisibleMenu(): void {
    const userRoles = this.loginService.getUserRoles().map(r => r.replace('ROLE_', '').toUpperCase());
    const hasBranches = this.preferenceService.isParentAccount();

    const filterMenu = (groups: MenuGroup[]) => {
      // Create a deep copy to avoid modifying the original private readonly structures
      return JSON.parse(JSON.stringify(groups)).filter((group: MenuGroup) => {
        // If group has roles defined, check if user has any of them
        const hasGroupAccess = !group.roles || group.roles.some(role => userRoles.includes(role));
        if (!hasGroupAccess) return false;

        // Filter individual items within the group
        const filteredItems = group.items.filter((item: MenuItem) => {
          const hasRoleAccess = !item.roles || item.roles.some(role => userRoles.includes(role));
          const hasBranchAccess = !item.requiresBranches || hasBranches;
          return hasRoleAccess && hasBranchAccess;
        });

        // Only show group if it has accessible items
        if (filteredItems.length > 0) {
          // If SUPER_ADMIN, update "Clients" title to "Hostel Details"
          if (userRoles.includes('SUPER_ADMIN')) {
            filteredItems.forEach(item => {
              if (item.route === '/core/outlet-getAll') {
                item.title = 'Hostel Details';
              }
            });
          }
          
          group.items = filteredItems;
          return true;
        }
        return false;
      });
    };

    this.visibleCollapsibleGroups = filterMenu([...this.collapsibleGroups]);
    this.visibleSettingsGroups = filterMenu([...this.settingsGroups]);
  }

  hasRole(role: string): boolean {
    return this.loginService.getUserRoles()
      .map(r => r.replace('ROLE_', '').toUpperCase())
      .includes(role.toUpperCase());
  }

  // Helper remaining for other potential logic
  get allGroups(): MenuGroup[] {
    return [...this.visibleCollapsibleGroups, ...this.visibleSettingsGroups];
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
    if (!this.isMobile && this.isCollapsed) {
      this.openedGroup = null;
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.isMobile || !this.isCollapsed || !this.openedGroup) {
      return;
    }
    const target = event.target as HTMLElement;
    const clickedInside = this.elementRef.nativeElement.contains(target);
    const clickedFloatingCard = target.closest('.floating-card');
    if (!clickedInside && !clickedFloatingCard) {
      this.openedGroup = null;
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isMobile && !this.isCollapsed) {
      this.toggleSidenav();
    }
    if (this.openedGroup) {
      this.openedGroup = null;
    }
  }

  private checkScreenSize(): void {
    const width = window.innerWidth;
    this.isMobile = width < this.MOBILE_BREAKPOINT;
    this.isTablet = width >= this.MOBILE_BREAKPOINT && width < this.TABLET_BREAKPOINT;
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
      });
  }

  private updateActiveMenu(url: string): void {
    if (this.isDashboardUrl(url)) {
      this.selectedMenu = 'dashboard';
      if (!this.isCollapsed && !this.isMobile) {
        this.autoOpenActiveGroup();
      }
      return;
    }
    const urlPath = url.split('?')[0];
    for (const group of this.allGroups) {
      for (const item of group.items) {
        const itemPath = item.route.split('|')[0];
        if (urlPath.includes(itemPath)) {
          this.selectedMenu = item.route;
          if (!this.isCollapsed && !this.isMobile) {
            this.openedGroup = group.key;
          }
          return;
        }
      }
    }
  }

  private isDashboardUrl(url: string): boolean {
    const urlPath = url.split('?')[0];
    // Only the form (no :id segment) is treated as dashboard-equivalent
    const isOutletForm = urlPath === '/core/outlet-onboarding';
    return (
      isOutletForm ||
      url.includes('/core/dashboard') ||
      url === '/core' ||
      url === '/' ||
      url === '/dashboard'
    );
  }

  private autoOpenActiveGroup(): void {
    const urlPath = this.router.url.split('?')[0];
    for (const group of this.allGroups) {
      for (const item of group.items) {
        const itemPath = item.route.split('|')[0];
        if (urlPath.includes(itemPath)) {
          this.openedGroup = group.key;
          return;
        }
      }
    }
  }

  toggleSidenav(): void {
    this.isCollapsed = !this.isCollapsed;
    this.toggle.emit();
    if (!this.isCollapsed) {
      this.autoOpenActiveGroup();
    } else {
      this.openedGroup = null;
    }
  }

  onGroupHeaderClick(event: Event, groupKey: string): void {
    event.stopPropagation();
    if (this.openedGroup === groupKey) {
      this.openedGroup = null;
      return;
    }
    if (this.isCollapsed && !this.isMobile) {
      const el = event.currentTarget as HTMLElement;
      const rect = el.getBoundingClientRect();
      this.floatingCardTop = rect.top;
    }
    this.openedGroup = groupKey;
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
      this.router.navigate([path], { queryParams });
    } else {
      this.router.navigate([route]);
    }
    this.selectedMenu = route;
    if (this.isMobile) {
      this.isCollapsed = true;
      this.openedGroup = null;
      this.toggle.emit();
    } else if (this.isCollapsed) {
      this.openedGroup = null;
    }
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

  isGroupActive(group: MenuGroup): boolean {
    return group.items.some((item) => this.isRouteActive(item.route));
  }

  trackByGroupKey(index: number, group: MenuGroup): string {
    return group.key;
  }

  trackByRoute(index: number, item: MenuItem): string {
    return item.route;
  }
}
