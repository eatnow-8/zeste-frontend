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
  icon: string;
  roles?: string[];
  requiresBranches?: boolean;
}

interface MenuSection {
  title: string;
  items: MenuItem[];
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
  selectedMenu = 'dashboard';
  
  // Starter Plan data
  hostelsUsed = 2;
  totalHostels = 5;

  private readonly menuSections: MenuSection[] = [
    {
      title: 'CORE',
      items: [
        { title: 'NAV.CLIENTS', route: '/core/outlet-getAll', icon: 'buildings', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] },
        { title: 'NAV.STAFF', route: '/core/staff-onboarding-getAll', icon: 'people', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] },
        { title: 'NAV.CATEGORIES', route: '/core/inventory/items-categories', icon: 'tag', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { title: 'NAV.MENU', route: '/core/menu', icon: 'bell', roles: ['ADMIN', 'SUPER_ADMIN'] }
      ]
    },
    {
      title: 'FINANCE',
      items: [
        { title: 'NAV.PAYMENTS', route: '/core/finance/payments', icon: 'credit-card', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO', 'FINANCE_MANAGER'] },
        { title: 'NAV.SUBSCRIPTION', route: '/core/finance/subscription-packages', icon: 'box', roles: ['ADMIN', 'CEO'] },
        { title: 'NAV.FEE_LEDGER', route: '/core/finance/fee-ledger', icon: 'file-earmark-text', roles: ['ADMIN', 'SUPER_ADMIN', 'FINANCE_MANAGER', 'CEO'] }
      ]
    },
    {
      title: 'INVENTORY',
      items: [
        { title: 'NAV.DASHBOARD', route: '/core/inventory/dashboard', icon: 'grid', roles: ['ADMIN', 'SUPER_ADMIN', 'INVENTORY_MANAGER'] },
        { title: 'NAV.INVENTORY_ITEMS', route: '/core/inventory/items', icon: 'box-seam', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { title: 'NAV.INVENTORY_STOCKS', route: '/core/inventory/stocks', icon: 'stack', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { title: 'NAV.SUPPLIERS', route: '/core/inventory/suppliers', icon: 'truck', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { title: 'NAV.PURCHASE_ORDERS', route: '/core/inventory/purchase-orders', icon: 'file-earmark-text', roles: ['ADMIN', 'SUPER_ADMIN'] }
      ]
    },
    {
      title: 'TENANT',
      items: [
        { title: 'NAV.TENANTS', route: '/core/tenant/management', icon: 'people', roles: ['ADMIN', 'SUPER_ADMIN'] },
        { title: 'NAV.ANNOUNCEMENTS', route: '/core/tenant/announcements', icon: 'megaphone', roles: ['ADMIN', 'SUPER_ADMIN', 'TENANT'] },
        { title: 'NAV.COMPLAINTS', route: '/core/tenant/complaints', icon: 'chat-left', roles: ['ADMIN', 'SUPER_ADMIN', 'TENANT'] }
      ]
    },
    {
      title: 'COMMUNICATION',
      items: [
        { title: 'NAV.COMMUNICATION', route: '/communication/templates', icon: 'envelope', roles: ['ADMIN', 'SUPER_ADMIN', 'CEO'] }
      ]
    }
  ];

  public visibleSections: MenuSection[] = [];

  get logoSrc(): string {
    return 'assets/Images/onehostel-logo.svg';
  }

  private readonly MOBILE_BREAKPOINT = 768;
  private destroy$ = new Subject<void>();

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

    this.visibleSections = this.menuSections.map(section => {
      const filteredItems = section.items.map(item => ({ ...item })).filter(item => {
        const hasRoleAccess = !item.roles || item.roles.some(role => userRoles.includes(role));
        const hasBranchAccess = !item.requiresBranches || hasBranches;
        return hasRoleAccess && hasBranchAccess;
      });

      // Special handling for SUPER_ADMIN Hostel Details
      if (userRoles.includes('SUPER_ADMIN')) {
        filteredItems.forEach(item => {
          if (item.route === '/core/outlet-getAll') {
            item.title = 'Hostel Details';
          }
        });
      }

      return {
        ...section,
        items: filteredItems
      };
    }).filter(section => section.items.length > 0);
  }

  hasRole(role: string): boolean {
    return this.loginService.getUserRoles()
      .map(r => r.replace('ROLE_', '').toUpperCase())
      .includes(role.toUpperCase());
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
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isMobile && !this.isCollapsed) {
      this.toggleSidenav();
    }
  }

  private checkScreenSize(): void {
    const width = window.innerWidth;
    this.isMobile = width < this.MOBILE_BREAKPOINT;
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
      return;
    }
    const urlPath = url.split('?')[0];
    for (const section of this.visibleSections) {
      for (const item of section.items) {
        const itemPath = item.route.split('|')[0];
        if (urlPath.includes(itemPath)) {
          this.selectedMenu = item.route;
          return;
        }
      }
    }
  }

  private isDashboardUrl(url: string): boolean {
    const urlPath = url.split('?')[0];
    return (
      url.includes('/core/dashboard') ||
      url === '/core' ||
      url === '/' ||
      url === '/dashboard'
    );
  }

  toggleSidenav(): void {
    this.isCollapsed = !this.isCollapsed;
    this.toggle.emit();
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
      this.toggle.emit();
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

  trackBySectionTitle(index: number, section: MenuSection): string {
    return section.title;
  }

  trackByRoute(index: number, item: MenuItem): string {
    return item.route;
  }
}
