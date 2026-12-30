import { ConfirmService } from '../../../shared/services/confirm.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { ApiService } from '../../../common-library/services/api.service';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import {
  SubscriptionService,
  MINIMUM_BILLING_MONTHLY,
  WHATSAPP_MESSAGES_PER_BED,
  PerBedPricingRule,
  ExtraWhatsappPack,
  WHATSAPP_USAGE_BREAKDOWN,
  ALL_INCLUDED_FEATURES,
  BillingTerm,
  ApiAllSubscriptionItem
} from '../services/subscription.service';

import { trackRow } from '../../../common-library/utils/track-by';
import { Clipboard } from '@angular/cdk/clipboard';
import {
  FilterField,
  SearchFilterDialogComponent,
  SearchFilterDialogData
} from '../../../shared/search-filter-dialog/search-filter-dialog.component';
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
  /** Hostel features the plan includes (the form's ticks). */
  features?: PackageModule[];
  /** Keys stored on the plan; null = an older plan that allows every hostel feature. */
  featureKeys?: string[] | null;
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
  private readonly confirmService = inject(ConfirmService);
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  activeTab: 'packages' | 'all-subscriptions' = 'packages';
  searchTerm = '';
  /** Filter-panel selections, kept per tab (the two tabs filter different fields). */
  packageFilters: Record<string, string> = {};
  subscriptionFilters: Record<string, string> = {};
  pageIndex = 0;
  pageSize = 5;
  pageSizeOptions = [5, 10, 25, 50, 100];
  stats = { total: 0, active: 0, premium: 0, free: 0 };
  packages: SubscriptionPackage[] = [];

  // All Subscriptions Across Tenants (Platform Admin API)
  allSubscriptions: ApiAllSubscriptionItem[] = [];
  isLoadingPackages = false;
  isLoadingSubscriptions = false;
  packagesError = false;
  subscriptionsError = false;

  // Per-Bed Subscription Info (matches the official pricing model document)
  perBedRates: PerBedPricingRule[] = [];
  /** The plan whose rates the info panel shows. */
  ratesPlan?: SubscriptionPackage;
  minimumBillingMonthly = MINIMUM_BILLING_MONTHLY;
  whatsappMessagesPerBed = WHATSAPP_MESSAGES_PER_BED;
  extraWhatsappPacks: ExtraWhatsappPack[] = [];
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
    private dialog: MatDialog,
    private clipboard: Clipboard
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
        this.buildInfoTables();
        this.cdr.markForCheck();
      });

    // CEO screen: /packages/all is platform-only (the service also guards on the CEO role).
    this.loadPackages();
    this.loadAllSubscriptions();
  }

  loadPackages(): void {
    this.isLoadingPackages = true;
    this.packagesError = false;
    this.cdr.markForCheck();
    this.subscriptionService.fetchPackagesFromApi()
      .pipe(finalize(() => { this.isLoadingPackages = false; this.cdr.markForCheck(); }))
      .subscribe({ error: () => { this.packagesError = true; this.packages = []; this.calculateStats(); } });
  }

  ngOnDestroy(): void {
    clearTimeout(this.copiedTimer);
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadAllSubscriptions(): void {
    this.isLoadingSubscriptions = true;
    this.subscriptionsError = false;
    this.cdr.markForCheck();

    this.subscriptionService.fetchAllSubscriptionsFromApi().subscribe(res => {
      this.isLoadingSubscriptions = false;
      if (res && res.success && Array.isArray(res.data)) {
        this.allSubscriptions = res.data;
      } else {
        this.allSubscriptions = [];
        this.subscriptionsError = !res?.success;
      }
      this.cdr.markForCheck();
    });
  }

  calculateStats(): void {
    this.stats.total = this.packages.length;
    this.stats.active = this.packages.filter(p => p.isActive).length;
    // Paid/Free count plans only: message packs are neither.
    const plans = this.packages.filter(p => this.isPlan(p));
    this.stats.premium = plans.filter(p => p.planType === 'paid').length;
    this.stats.free = plans.filter(p => p.planType === 'free').length;
  }

  private isPlan(p: SubscriptionPackage): boolean {
    return (p.packageCategory || 'SUBSCRIPTION_PLAN') === 'SUBSCRIPTION_PLAN';
  }

  /** Info panel tables come from the live catalogue: one paid per-bed plan's rates and the WhatsApp packs. */
  private buildInfoTables(): void {
    const active = this.packages.filter(p => p.isActive);
    const perBed = active.filter(p => this.isPlan(p) && p.planType === 'paid' && p.pricingMode !== 'flat' && !!p.perBedPriceMonthly);
    this.ratesPlan = perBed.find(p => p.recommended) ?? perBed[0];
    const plan = this.ratesPlan;
    this.minimumBillingMonthly = plan ? (plan.minMonthlyBilling ?? 0) : MINIMUM_BILLING_MONTHLY;
    const monthly = plan?.perBedPriceMonthly ?? 0;
    const terms: [BillingTerm, string, number, number | null | undefined][] = [
      ['monthly', 'Monthly Plan', 1, plan?.perBedPriceMonthly],
      ['six_months', '6 Months Plan', 6, plan?.perBedPriceSixMonths],
      ['annual', '1 Year Plan', 12, plan?.perBedPriceAnnual]
    ];
    this.perBedRates = terms
      .filter(([, , , price]) => !!price)
      .map(([term, label, months, price]) => {
        const save = monthly ? Math.round((1 - price! / monthly) * 100) : 0;
        return { term, label, months, pricePerBedMonthly: price!, discountText: save > 0 ? `Save ~${save}%` : 'Standard pricing' };
      });
    this.extraWhatsappPacks = active
      .filter(p => p.packageCategory === 'WHATSAPP_ADDON')
      .map(p => ({ id: String(p.id), name: p.name, messages: p.addOnMessageCount ?? 0, price: p.addOnPrice ?? 0 }));
  }

  get filteredPackages(): SubscriptionPackage[] {
    const term = this.searchTerm.trim().toLowerCase();
    const { status, planType, category } = this.packageFilters;
    return this.packages.filter(p =>
      (!term || p.name.toLowerCase().includes(term) || String(p.id).includes(term)) &&
      (!status || (status === 'active') === p.isActive) &&
      (!planType || (this.isPlan(p) && p.planType === planType)) &&
      (!category || (p.packageCategory || 'SUBSCRIPTION_PLAN') === category)
    );
  }

  get filteredSubscriptions(): ApiAllSubscriptionItem[] {
    const term = this.searchTerm.trim().toLowerCase();
    const { status, cycle, packageId } = this.subscriptionFilters;
    return this.allSubscriptions.filter(s =>
      (!term ||
        (s.clientId || '').toLowerCase().includes(term) ||
        (s.packageId || '').toLowerCase().includes(term) ||
        (s.status || '').toLowerCase().includes(term)) &&
      (!status || (s.status || '').toUpperCase() === status) &&
      (!cycle || (s.billingCycle || '').toUpperCase() === cycle) &&
      (!packageId || s.packageId === packageId)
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

  // ===== All client subscriptions tab =====

  readonly subscriptionColumns = ['client', 'package', 'cycle', 'term', 'status', 'beds', 'amount', 'whatsapp'];

  setTab(tab: 'packages' | 'all-subscriptions'): void {
    this.activeTab = tab;
    this.pageIndex = 0;
  }

  /** Package name for a subscription's package id (falls back to the short id). */
  packageName(packageId: string): string {
    const pkg = this.packages.find(p => p.apiId === packageId || String(p.id) === packageId);
    return pkg?.name ?? 'Unknown package';
  }

  /** Long ids (UUIDs, Mongo ids) shortened for the table; the full id is in the tooltip. */
  shortId(id: string | null | undefined): string {
    if (!id) return '-';
    return id.length > 14 ? `${id.slice(0, 8)}…${id.slice(-4)}` : id;
  }

  /** Client id whose copy button shows the "copied" tick for a moment. */
  copiedClientId: string | null = null;
  private copiedTimer?: ReturnType<typeof setTimeout>;

  copyClientId(clientId: string, event?: Event): void {
    event?.stopPropagation();
    if (!clientId) return;
    if (this.clipboard.copy(clientId)) {
      this.copiedClientId = clientId;
      this.api.openSnackBar('Client ID copied to clipboard.', 'SUCCESS');
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => {
        this.copiedClientId = null;
        this.cdr.markForCheck();
      }, 2000);
    } else {
      this.api.openSnackBar('Could not copy the client ID.', 'WARN');
    }
    this.cdr.markForCheck();
  }

  cycleLabel(cycle: string | null | undefined): string {
    const c = (cycle || 'DEFAULT').toLowerCase().replace(/_/g, ' ');
    return c.charAt(0).toUpperCase() + c.slice(1);
  }

  cycleTone(cycle: string | null | undefined): string {
    switch ((cycle || '').toUpperCase()) {
      case 'MONTHLY': return 'info';
      case 'QUARTERLY': return 'primary';
      case 'HALF_YEARLY':
      case 'YEARLY':
      case 'ANNUAL': return 'purple';
      default: return 'neutral';
    }
  }

  statusLabel(status: string | null | undefined): string {
    const s = (status || 'Unknown').toLowerCase().replace(/_/g, ' ');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  statusTone(status: string | null | undefined): string {
    switch ((status || '').toUpperCase()) {
      case 'ACTIVE': return 'success';
      case 'TRIAL':
      case 'TRIALING': return 'info';
      case 'PENDING':
      case 'GRACE':
      case 'GRACE_PERIOD':
      case 'PAST_DUE': return 'warning';
      case 'EXPIRED':
      case 'CANCELLED':
      case 'CANCELED':
      case 'SUSPENDED':
      case 'FAILED': return 'error';
      default: return 'neutral';
    }
  }

  onPageChange(index: number): void {
    this.pageIndex = index;
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.pageIndex = 0;
  }

  /** Filters of the tab on screen. */
  get activeFilters(): Record<string, string> {
    return this.activeTab === 'packages' ? this.packageFilters : this.subscriptionFilters;
  }

  get activeFilterCount(): number {
    return Object.keys(this.activeFilters).length;
  }

  /** Opens the shared slide-in filter panel (same as Hostels) with the current tab's fields. */
  onFilter(): void {
    const isPackages = this.activeTab === 'packages';
    const data: SearchFilterDialogData = {
      title: isPackages ? 'Filter packages' : 'Filter client subscriptions',
      fields: isPackages ? this.packageFilterFields() : this.subscriptionFilterFields(),
      currentFilters: { ...this.activeFilters }
    };

    this.dialog.open(SearchFilterDialogComponent, {
      width: '420px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: ['custom-dialog-container', 'full-screen-on-mobile'],
      backdropClass: 'cdk-overlay-dark-backdrop',
      hasBackdrop: true,
      disableClose: false,
      autoFocus: false,
      data
    }).afterClosed()
      .pipe(takeUntil(this.destroy$))
      .subscribe((result: Record<string, string> | null | undefined) => {
        if (!result) return;
        if (isPackages) {
          this.packageFilters = result;
        } else {
          this.subscriptionFilters = result;
        }
        this.pageIndex = 0;
        this.cdr.markForCheck();
      });
  }

  private packageFilterFields(): FilterField[] {
    return [
      {
        key: 'status', label: 'Status', type: 'select', icon: 'bi-circle-half',
        options: [
          { value: 'active', label: 'Active' },
          { value: 'inactive', label: 'Inactive' }
        ]
      },
      {
        key: 'planType', label: 'Plan type', type: 'select', icon: 'bi-tag',
        options: [
          { value: 'paid', label: 'Paid' },
          { value: 'free', label: 'Free' }
        ]
      },
      {
        key: 'category', label: 'Category', type: 'select', icon: 'bi-box-seam',
        options: [
          { value: 'SUBSCRIPTION_PLAN', label: 'Subscription plan' },
          { value: 'WHATSAPP_ADDON', label: 'WhatsApp add-on' },
          { value: 'SMS_ADDON', label: 'SMS add-on' }
        ]
      }
    ];
  }

  /** Status and cycle options come from the loaded subscriptions, so they match the data. */
  private subscriptionFilterFields(): FilterField[] {
    const distinct = (values: (string | null | undefined)[]) =>
      [...new Set(values.filter((v): v is string => !!v).map(v => v.toUpperCase()))].sort();

    return [
      {
        key: 'status', label: 'Status', type: 'select', icon: 'bi-circle-half',
        options: distinct(this.allSubscriptions.map(s => s.status))
          .map(v => ({ value: v, label: this.statusLabel(v) }))
      },
      {
        key: 'cycle', label: 'Billing cycle', type: 'select', icon: 'bi-arrow-repeat',
        options: distinct(this.allSubscriptions.map(s => s.billingCycle))
          .map(v => ({ value: v, label: this.cycleLabel(v) }))
      },
      {
        key: 'packageId', label: 'Package', type: 'select', icon: 'bi-box-seam',
        options: [...new Set(this.allSubscriptions.map(s => s.packageId).filter(Boolean))]
          .map(id => ({ value: id, label: this.packageName(id) }))
          .sort((a, b) => a.label.localeCompare(b.label))
      }
    ];
  }

  onReset(): void {
    this.searchTerm = '';
    if (this.activeTab === 'packages') {
      this.packageFilters = {};
    } else {
      this.subscriptionFilters = {};
    }
    this.pageIndex = 0;
    this.pageSize = 5;
  }

  getPageNumbers(): number[] {
    const total = this.activeTab === 'packages' ? this.filteredPackages.length : this.filteredSubscriptions.length;
    const pages = Math.max(1, Math.ceil(total / this.pageSize));
    return Array.from({ length: pages }, (_, i) => i);
  }

  get totalRecords(): number {
    return this.activeTab === 'packages' ? this.filteredPackages.length : this.filteredSubscriptions.length;
  }

  get startIndex(): number {
    return this.totalRecords === 0 ? 0 : this.pageIndex * this.pageSize + 1;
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
  priceForBeds(beds: number, term: BillingTerm): number | null {
    const price = this.rateFor(term);
    return price === null ? null : Math.max(this.minimumBillingMonthly, beds * price);
  }

  /** Null when the shown plan does not offer that term. */
  rateFor(term: BillingTerm): number | null {
    return this.perBedRates.find(r => r.term === term)?.pricePerBedMonthly ?? null;
  }

  openCreateModal(): void {
    this.router.navigate(['/core/finance/subscription-packages-modal']);
  }

  openEditModal(pkg: SubscriptionPackage): void {
    this.router.navigate(['/core/finance/subscription-packages-modal'], {
      queryParams: { id: pkg.apiId || String(pkg.id) },
    });
  }

  deletePackage(pkg: SubscriptionPackage): void {
    if (pkg.isDefault) return;
    const targetId = pkg.apiId || String(pkg.id);
    this.confirmService.confirmDelete(`the package "${pkg.name}"`).subscribe(ok => {
      if (!ok) return;
      this.subscriptionService.deletePackageFromApi(targetId).subscribe(res => {
        if (res && res.success) {
          this.api.openSnackBar(res.message || `Package "${pkg.name}" deleted.`, 'SUCCESS');
        } else {
          this.api.openSnackBar(res?.message || 'Cannot delete package as it is currently in use.', 'ERROR');
        }
      });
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
    return this.includedItems(pkg).length;
  }

  /** Extra modules followed by hostel features the plan includes, for the Modules column. */
  includedItems(pkg: SubscriptionPackage): PackageModule[] {
    return [...pkg.modules, ...(pkg.features ?? [])].filter((m) => m.included);
  }
}
