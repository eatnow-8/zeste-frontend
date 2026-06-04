import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

export type PlanType = 'paid' | 'free';

export interface PackageModule {
  key: string;
  label: string;
  included: boolean;
}

export interface SubscriptionPackage {
  id: number;
  name: string;
  description?: string;
  planType: PlanType;
  packageType: 'standard' | 'trial' | 'custom';
  currency: 'INR';
  monthlyPrice?: number | null;
  annualPrice?: number | null;
  lifetimePrice?: number | null;
  trialDays?: number | null;
  recommended: boolean;
  isPrivate: boolean;
  isActive: boolean;
  isDefault: boolean;
  modules: PackageModule[];
}

@Component({
  selector: 'app-subscription-packages',
  templateUrl: './subscription-packages.component.html',
  styleUrls: ['./subscription-packages.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionPackagesComponent implements OnInit {
  searchTerm = '';
  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions = [5, 10, 25, 50, 100];
  stats = {
    total: 0,
    active: 0,
    premium: 0,
    free: 0
  };

  packages: SubscriptionPackage[] = [
    {
      id: 1,
      name: 'Default',
      description: 'Base access used when no package is selected.',
      planType: 'free',
      packageType: 'standard',
      currency: 'INR',
      monthlyPrice: null,
      annualPrice: null,
      lifetimePrice: null,
      trialDays: null,
      recommended: false,
      isPrivate: false,
      isActive: true,
      isDefault: true,
      modules: [
        { key: 'hostel', label: 'Hostel Management', included: true },
        { key: 'rooms', label: 'Room & Bed Allocation', included: true },
        { key: 'fees', label: 'Fees & Invoicing', included: false },
        { key: 'online-pay', label: 'Online Payments', included: false },
        { key: 'reports', label: 'Reports & Analytics', included: true },
      ],
    },
    {
      id: 2,
      name: 'Growth',
      description: 'For growing hostels and PGs.',
      planType: 'paid',
      packageType: 'standard',
      currency: 'INR',
      monthlyPrice: 999,
      annualPrice: 9999,
      lifetimePrice: null,
      trialDays: 14,
      recommended: true,
      isPrivate: false,
      isActive: true,
      isDefault: false,
      modules: [
        { key: 'hostel', label: 'Hostel Management', included: true },
        { key: 'rooms', label: 'Room & Bed Allocation', included: true },
        { key: 'fees', label: 'Fees & Invoicing', included: true },
        { key: 'online-pay', label: 'Online Payments', included: true },
        { key: 'visitors', label: 'Visitor Log', included: true },
        { key: 'maintenance', label: 'Maintenance Tickets', included: true },
        { key: 'reports', label: 'Reports & Analytics', included: true },
      ],
    },
    {
      id: 3,
      name: 'Ultimate Access',
      description: 'Unlimited modules and premium support.',
      planType: 'paid',
      packageType: 'custom',
      currency: 'INR',
      monthlyPrice: 2499,
      annualPrice: 24999,
      lifetimePrice: 79999,
      trialDays: 30,
      recommended: false,
      isPrivate: false,
      isActive: true,
      isDefault: false,
      modules: [
        { key: 'hostel', label: 'Hostel Management', included: true },
        { key: 'rooms', label: 'Room & Bed Allocation', included: true },
        { key: 'fees', label: 'Fees & Invoicing', included: true },
        { key: 'online-pay', label: 'Online Payments', included: true },
        { key: 'visitors', label: 'Visitor Log', included: true },
        { key: 'maintenance', label: 'Maintenance Tickets', included: true },
        { key: 'inventory', label: 'Inventory', included: true },
        { key: 'mess', label: 'Mess / Canteen', included: true },
        { key: 'integrations', label: 'Payment / SMS Integrations', included: true },
        { key: 'reports', label: 'Advanced Reports', included: true },
      ],
    },
  ];

  constructor(
    public router: Router,
    private api: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) { }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Subscription', url: '/core/finance/subscription-packages' },
      { label: 'Packages', url: '/core/finance/subscription-packages' }
    ]);
    this.calculateStats();
    this.cdr.markForCheck();
  }

  calculateStats(): void {
    this.stats.total = this.packages.length;
    this.stats.active = this.packages.filter(p => p.isActive).length;
    this.stats.premium = this.packages.filter(p => p.planType === 'paid').length;
    this.stats.free = this.packages.filter(p => p.planType === 'free').length;
  }

  get filteredPackages(): SubscriptionPackage[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.packages;
    return this.packages.filter(
      (p) => p.name.toLowerCase().includes(term) || String(p.id).includes(term)
    );
  }

  get paginatedPackages(): SubscriptionPackage[] {
    const start = this.pageIndex * this.pageSize;
    return this.filteredPackages.slice(start, start + this.pageSize);
  }

  onPageChange(index: number): void {
    this.pageIndex = index;
  }

  onPageSizeChange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.pageSize = Number(target.value);
    this.pageIndex = 0;
  }

  onFilter(): void {
    // Basic cycling for 'status' filter conceptually if it existed, 
    // or just a placeholder if no specific filter is selected yet.
    // Let's implement active/inactive toggle for now.
    const activeOnly = this.packages.every(p => p.isActive);
    // This is just a conceptual placeholder matching the reference's "cycle" pattern
    console.log('Filter clicked');
  }

  onReset(): void {
    this.searchTerm = '';
    this.pageIndex = 0;
    this.pageSize = 5;
    this.calculateStats();
  }

  getPageNumbers(): number[] {
    const total = this.filteredPackages.length;
    const pages = Math.ceil(total / this.pageSize);
    return Array.from({ length: pages }, (_, i) => i);
  }

  get totalRecords(): number {
    return this.filteredPackages.length;
  }

  get startIndex(): number {
    return this.pageIndex * this.pageSize + 1;
  }

  get endIndex(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.totalRecords);
  }

  openCreateModal(): void {
    this.router.navigate(['/core/finance/subscription-packages-modal'], {
      state: { mode: 'create' },
    });
  }

  openEditModal(pkg: SubscriptionPackage): void {
    this.router.navigate(['/core/finance/subscription-packages-modal'], {
      state: { mode: 'edit', value: pkg },
    });
  }

  deletePackage(pkg: SubscriptionPackage): void {
    if (pkg.isDefault) return;
    this.packages = this.packages.filter((p) => p.id !== pkg.id);
  }

  countIncludedModules(pkg: SubscriptionPackage): number {
    return pkg.modules.filter((m) => m.included).length;
  }
}
