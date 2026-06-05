import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { SubscriptionService } from '../services/subscription.service';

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
export class SubscriptionPackagesComponent implements OnInit, OnDestroy {
  searchTerm = '';
  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions = [5, 10, 25, 50, 100];
  stats = { total: 0, active: 0, premium: 0, free: 0 };
  packages: SubscriptionPackage[] = [];

  private destroy$ = new Subject<void>();

  constructor(
    public router: Router,
    private api: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private subscriptionService: SubscriptionService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Subscription', url: '/core/finance/subscription-packages' },
      { label: 'Packages', url: '/core/finance/subscription-packages' }
    ]);

    this.subscriptionService.packages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(pkgs => {
        this.packages = pkgs;
        this.calculateStats();
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.pageIndex = 0;
  }

  onFilter(): void {
    console.log('Filter clicked');
  }

  onReset(): void {
    this.searchTerm = '';
    this.pageIndex = 0;
    this.pageSize = 5;
  }

  getPageNumbers(): number[] {
    const pages = Math.ceil(this.filteredPackages.length / this.pageSize);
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
    this.subscriptionService.deletePackage(pkg.id);
    this.api.openSnackBar(`Package "${pkg.name}" deleted.`, 'SUCCESS');
  }

  countIncludedModules(pkg: SubscriptionPackage): number {
    return pkg.modules.filter((m) => m.included).length;
  }
}
