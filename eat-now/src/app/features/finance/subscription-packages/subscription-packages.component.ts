import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import {
  SubscriptionService,
  PER_BED_RATES,
  MINIMUM_BILLING_MONTHLY,
  WHATSAPP_MESSAGES_PER_BED,
  EXTRA_WHATSAPP_PACKS,
  WHATSAPP_USAGE_BREAKDOWN,
  ALL_INCLUDED_FEATURES,
  BillingTerm,
  ApiAllSubscriptionItem
} from '../services/subscription.service';

import { trackRow } from '../../../common-library/utils/track-by';
export type PlanType = 'paid' | 'free';

export interface PackageModule {
  key: string;
  label: string;
  included: boolean;
}

/**
 * UI view of a backend Package. Limits use null for "unlimited" (backend semantics).
 * pricingMode 'flat' maps monthlyPrice to fixedPackagePricing; 'per_bed' uses the per-bed fields.
 */
export interface SubscriptionPackage {
  id: number | string;
  apiId?: string;
  name: string;
  packageCategory?: 'SUBSCRIPTION_PLAN' | 'WHATSAPP_ADDON' | 'SMS_ADDON' | string;
  addOnMessageCount?: number | null;
  addOnPrice?: number | null;
  /** Months purchased pack messages stay valid (backend default 12). */
  addOnValidityMonths?: number | null;
  description?: string;
  planType: PlanType;
  packageType: 'standard' | 'trial' | 'custom' | string;
  currency: 'INR' | string;
  pricingMode?: 'per_bed' | 'flat';
  /** Flat monthly price (fixedPackagePricing). Only used when pricingMode is 'flat'. */
  monthlyPrice?: number | null;
  perBedPriceMonthly?: number | null;
  perBedPriceSixMonths?: number | null;
  perBedPriceAnnual?: number | null;
  minMonthlyBilling?: number | null;
  maxBeds?: number | null;
  maxBranches?: number | null;
  storageLimitMb?: number | null;
  emailsPerMonth?: number | null;
  smsPerBedPerMonth?: number | null;
  whatsappEnabled?: boolean;
  whatsappQuotaPerBed?: number | null;
  recommended: boolean;
  isPrivate: boolean;
  isActive: boolean;
  /** Backend defaultFree: the plan every owner gets by default. */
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
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  activeTab: 'packages' | 'all-subscriptions' = 'packages';
  searchTerm = '';
  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions = [5, 10, 25, 50, 100];
  stats = { total: 0, active: 0, premium: 0, free: 0 };
  packages: SubscriptionPackage[] = [];

  // All Subscriptions Across Tenants (Platform Admin API)
  allSubscriptions: ApiAllSubscriptionItem[] = [];
  isLoadingSubscriptions = false;

  // Per-Bed Subscription Info (matches the official pricing model document)
  perBedRates = PER_BED_RATES;
  minimumBillingMonthly = MINIMUM_BILLING_MONTHLY;
  whatsappMessagesPerBed = WHATSAPP_MESSAGES_PER_BED;
  extraWhatsappPacks = EXTRA_WHATSAPP_PACKS;
  whatsappBreakdown = WHATSAPP_USAGE_BREAKDOWN;
  includedFeatures = ALL_INCLUDED_FEATURES;
  exampleBedCapacities = [50, 100, 150, 300, 500];

  @ViewChild('infoDialogTemplate') infoDialogTemplate!: any;
  private infoDialogRef: any = null;

  private destroy$ = new Subject<void>();

  constructor(
    public router: Router,
    private api: ApiService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private subscriptionService: SubscriptionService,
    private dialog: MatDialog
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

    // CEO screen: /packages/all is platform-only (the service also guards on the CEO role).
    this.subscriptionService.fetchPackagesFromApi().subscribe();
    this.loadAllSubscriptions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadAllSubscriptions(): void {
    this.isLoadingSubscriptions = true;
    this.cdr.markForCheck();

    this.subscriptionService.fetchAllSubscriptionsFromApi().subscribe(res => {
      this.isLoadingSubscriptions = false;
      if (res && res.success && Array.isArray(res.data)) {
        this.allSubscriptions = res.data;
      } else {
        this.allSubscriptions = [];
      }
      this.cdr.markForCheck();
    });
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

  get filteredSubscriptions(): ApiAllSubscriptionItem[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) return this.allSubscriptions;
    return this.allSubscriptions.filter(
      (s) => (s.clientId || '').toLowerCase().includes(term) ||
             (s.packageId || '').toLowerCase().includes(term) ||
             (s.status || '').toLowerCase().includes(term)
    );
  }

  get paginatedPackages(): SubscriptionPackage[] {
    const start = this.pageIndex * this.pageSize;
    return this.filteredPackages.slice(start, start + this.pageSize);
  }

  get paginatedSubscriptions(): ApiAllSubscriptionItem[] {
    const start = this.pageIndex * this.pageSize;
    return this.filteredSubscriptions.slice(start, start + this.pageSize);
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
    const total = this.activeTab === 'packages' ? this.filteredPackages.length : this.filteredSubscriptions.length;
    const pages = Math.ceil(total / this.pageSize);
    return Array.from({ length: pages }, (_, i) => i);
  }

  get totalRecords(): number {
    return this.activeTab === 'packages' ? this.filteredPackages.length : this.filteredSubscriptions.length;
  }

  get startIndex(): number {
    return this.pageIndex * this.pageSize + 1;
  }

  get endIndex(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.totalRecords);
  }

  openInfoDialog(): void {
    if (this.infoDialogRef) return;
    this.infoDialogRef = this.dialog.open(this.infoDialogTemplate, {
      width: '760px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true,
      autoFocus: false
    });
    this.infoDialogRef.afterClosed().subscribe(() => {
      this.infoDialogRef = null;
      this.cdr.markForCheck();
    });
  }

  closeInfoDialog(): void {
    this.infoDialogRef?.close();
  }

  /** Monthly price for a given bed count under a given billing term — same formula behind the pricing table. */
  priceForBeds(beds: number, term: BillingTerm): number {
    return this.subscriptionService.calculatePerBedPrice(beds, term).effectiveMonthly;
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
    const targetId = pkg.apiId || String(pkg.id);
    this.subscriptionService.deletePackageFromApi(targetId).subscribe(res => {
      if (res && res.success) {
        this.api.openSnackBar(res.message || `Package "${pkg.name}" deleted.`, 'SUCCESS');
      } else {
        this.api.openSnackBar(res?.message || 'Cannot delete package as it is currently in use.', 'ERROR');
      }
    });
  }

  /** Short price text for the catalogue: flat monthly, per-bed monthly, or add-on pack price. */
  pricingLabel(pkg: SubscriptionPackage): string {
    if (pkg.packageCategory === 'WHATSAPP_ADDON' || pkg.packageCategory === 'SMS_ADDON') {
      const channel = pkg.packageCategory === 'SMS_ADDON' ? 'SMS' : 'WhatsApp';
      return `₹${pkg.addOnPrice ?? 0} for ${pkg.addOnMessageCount ?? 0} ${channel} msgs`;
    }
    if (pkg.planType === 'free') return 'Free';
    if (pkg.pricingMode === 'flat') return `₹${pkg.monthlyPrice ?? 0} /mo (flat)`;
    return pkg.perBedPriceMonthly != null ? `₹${pkg.perBedPriceMonthly} /bed/mo` : '—';
  }

  countIncludedModules(pkg: SubscriptionPackage): number {
    return pkg.modules.filter((m) => m.included).length;
  }
}
