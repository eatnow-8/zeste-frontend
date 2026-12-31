import { PlanLimitService } from '../../../shared/services/plan-limit.service';
import { FeatureService } from '../../../shared/services/feature.service';
import { AppConfigService } from '../../../shared/services/app-config.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject, firstValueFrom } from 'rxjs';
import { takeUntil, switchMap } from 'rxjs/operators';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { PaymentService } from '../../../shared/services/payment.service';
import {
  SubscriptionService,
  ActiveSubscription,
  BillingTerm,
  MINIMUM_BILLING_MONTHLY,
  WHATSAPP_MESSAGES_PER_BED,
  WHATSAPP_USAGE_BREAKDOWN,
  ALL_INCLUDED_FEATURES,
  ExtraWhatsappPack,
  PerBedPricingRule,
  ApiAvailablePlan,
  ApiQuoteAddOn,
  HOSTEL_FEATURES,
  PLAN_MODULES, RETIRED_MODULES,
  ApiSubscriptionQuoteResponseData,
  cycleToTerm,
  termToCycle
} from '../services/subscription.service';
import {
  PlanStatusInfo,
  SubscriptionUsageView,
  UsageMeter,
  subscriptionStatusClass,
  subscriptionStatusLabel
} from '../services/subscription.models';

interface PlanCard {
  packageId: string;
  name: string;
  perBedMonthly: number | null;
  termTotal: number | null;
  months: number;
  whatsapp: number | null;
  modules: string[];
  features: string[];
  current: boolean;
}

@Component({
  selector: 'app-subscription-upgrade',
  templateUrl: './subscription-upgrade.component.html',
  styleUrls: ['./subscription-upgrade.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionUpgradeComponent implements OnInit, OnDestroy {
  private readonly planLimit = inject(PlanLimitService);
  selectedTerm: BillingTerm = 'annual'; // Default 1 Year Plan (Best Offer)

  // State
  isProcessing = false;
  isLoadingQuote = false;
  upgradeSuccess = false;
  /** Set when a payment was authorised but not yet captured (verify returned PENDING). */
  paymentPending = false;
  /** Add-on packs ticked for this order; they are paid together with the plan in one payment. */
  selectedAddonIds: string[] = [];
  termOptions: { term: BillingTerm; label: string; save: number }[] = [];
  planCards: PlanCard[] = [];
  /** Why the exact price could not be loaded (shown in the order summary with a retry). */
  quoteError = '';
  showWhatsappDetails = false;

  // Live API Quote Data & Available Plans (/plans/available: one row per plan per billing cycle)
  liveQuoteData: ApiSubscriptionQuoteResponseData | null = null;
  availablePlans: ApiAvailablePlan[] = [];
  /** Plans the owner can choose (unique by packageId). */
  planChoices: { packageId: string; packageName: string }[] = [];
  selectedPackageId: string | null = null;
  /** True once the owner picked a plan themselves (stops auto-selecting the current plan). */
  private planPickedByUser = false;

  // Data references from service
  perBedRates: PerBedPricingRule[] = [];
  extraWhatsappPacks: ExtraWhatsappPack[] = [];
  whatsappBreakdown = WHATSAPP_USAGE_BREAKDOWN;
  includedFeatures: string[] = ALL_INCLUDED_FEATURES;
  minimumBillingMonthly = MINIMUM_BILLING_MONTHLY;
  whatsappMessagesPerBed = WHATSAPP_MESSAGES_PER_BED;
  exampleBedCapacities = [25, 50, 100, 150, 300, 500];

  @ViewChild('infoDialogTemplate') infoDialogTemplate!: any;
  private infoDialogRef: any = null;

  activeSubscription: ActiveSubscription | null = null;

  /** Plan status from subscriptions/current (ACTIVE / GRACE / EXPIRED, end date, graceUntil). */
  planStatus: PlanStatusInfo | null = null;
  /** Usage vs plan limits from subscriptions/usage. */
  usage: SubscriptionUsageView | null = null;
  usageLoading = false;
  usageError = false;

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private subscriptionService: SubscriptionService,
    private paymentService: PaymentService,
    private apiService: ApiService,
    private featureService: FeatureService,
    private dialog: MatDialog,
    public appConfig: AppConfigService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Dashboard', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'My plan', url: '/core/finance/subscription-upgrade' }
    ]);

    // 0. Current subscription and quota balance (POST /subscriptioncore/subscriptions/current)
    this.loadCurrentPlan();
    // 0b. Usage vs plan limits (POST /subscriptioncore/subscriptions/usage)
    this.loadUsage();

    this.subscriptionService.activeSubscription$
      .pipe(takeUntil(this.destroy$))
      .subscribe(sub => {
        this.activeSubscription = sub;
        this.buildPlanCards();
        if (sub && sub.planType !== 'free') {
          this.selectedTerm = sub.billingTerm || 'annual';
        }
        // Preselect the owner's current plan once the plan list is known.
        if (!this.planPickedByUser && sub?.packageId && this.planChoices.some(p => p.packageId === String(sub.packageId))
            && this.selectedPackageId !== String(sub.packageId)) {
          this.selectPlan(String(sub.packageId));
        }
        this.cdr.markForCheck();
      });

    // 1. Plans the owner can buy (POST /subscriptioncore/plans/available)
    this.subscriptionService.fetchAvailablePlansFromApi().subscribe(res => {
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        this.availablePlans = res.data;
        const seen = new Set<string>();
        this.planChoices = res.data
          .filter(p => !seen.has(p.packageId) && !!seen.add(p.packageId))
          .map(p => ({ packageId: p.packageId, packageName: p.packageName }));
        const current = this.activeSubscription?.packageId ? String(this.activeSubscription.packageId) : null;
        const initial = current && this.planChoices.some(p => p.packageId === current)
          ? current
          : this.planChoices[0].packageId;
        this.selectPlan(initial);
        this.buildPlanCards();
      } else {
        this.availablePlans = [];
        this.planChoices = [];
        this.perBedRates = [];
        this.selectedPackageId = null;
      }
      this.cdr.markForCheck();
    });

    // 2. Add-on message packs (POST /subscriptioncore/packages/addons/available)
    this.subscriptionService.fetchAvailableAddonPacksFromApi().subscribe(res => {
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        this.extraWhatsappPacks = res.data.map(p => ({
          id: p.packageId,
          name: p.packageName,
          messages: p.messageCount,
          price: p.price
        }));
      } else {
        this.extraWhatsappPacks = [];
      }
      this.cdr.markForCheck();
    });
  }

  loadCurrentPlan(): void {
    this.subscriptionService.fetchCurrentSubscriptionFromApi()
      .pipe(takeUntil(this.destroy$))
      .subscribe(res => {
        if (res && res.success) {
          this.planStatus = this.subscriptionService.toPlanStatus(res.data);
        } else if (res && res.message) {
          this.apiService.openSnackBar(res.message, 'ERROR');
        }
        this.cdr.markForCheck();
      });
  }

  loadUsage(): void {
    this.usageLoading = true;
    this.usageError = false;
    this.cdr.markForCheck();
    this.subscriptionService.getUsage()
      .pipe(switchMap(view => this.planLimit.withLocations(view)), takeUntil(this.destroy$))
      .subscribe({
        next: view => {
          this.usage = view;
          this.usageError = !view;
          this.usageLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.usage = null;
          this.usageError = true;
          this.usageLoading = false;
          this.cdr.markForCheck();
        }
      });
  }

  /** Status shown on the My plan card: usage payload first, then subscriptions/current. */
  get effectiveStatus(): PlanStatusInfo | null {
    return this.planStatus || this.usage?.plan || null;
  }

  get statusLabel(): string {
    return subscriptionStatusLabel(this.effectiveStatus?.status);
  }

  get statusClass(): string {
    return subscriptionStatusClass(this.effectiveStatus?.status);
  }

  get daysLeftText(): string {
    const d = this.effectiveStatus?.daysLeft;
    if (d === null || d === undefined) return '';
    if (d < 0) return `${Math.abs(d)} day${d === -1 ? '' : 's'} ago`;
    if (d === 0) return 'today';
    return `${d} day${d === 1 ? '' : 's'} left`;
  }

  /** Formats a meter value; storage is MB and shown in GB from 1024 MB. */
  formatMeterValue(meter: UsageMeter, value: number | null): string {
    if (value === null) return 'Unlimited';
    if (meter.unit === 'MB') {
      return value >= 1024 ? `${(value / 1024).toFixed(value % 1024 === 0 ? 0 : 1)} GB` : `${value} MB`;
    }
    return value.toLocaleString('en-IN');
  }

  meterWidth(meter: UsageMeter): number {
    return Math.min(100, Math.max(0, meter.percent));
  }

  trackByMeter(_: number, m: UsageMeter): string {
    return m.key;
  }

  trackByModule(_: number, m: string): string {
    return m;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onPlanClick(packageId: string): void {
    this.planPickedByUser = true;
    this.selectPlan(packageId);
  }

  /** Choose the target plan; rebuilds the term cards from that plan's rows. */
  selectPlan(packageId: string): void {
    this.selectedPackageId = packageId;
    this.perBedRates = this.availablePlans
      .filter(p => p.packageId === packageId)
      .map(plan => ({
        term: cycleToTerm(String(plan.billingCycle)),
        label: plan.termMonths === 12 ? '1 Year Plan (Best Offer)' : plan.termMonths === 6 ? '6 Months Plan' : 'Monthly Plan',
        pricePerBedMonthly: plan.pricePerBedPerMonth,
        months: plan.termMonths,
        discountText: plan.discountPercentage > 0 ? `Save ~${Math.round(plan.discountPercentage)}%` : 'Standard pricing'
      }));
    if (this.perBedRates.length > 0 && !this.perBedRates.some(r => r.term === this.selectedTerm)) {
      this.selectedTerm = this.perBedRates[this.perBedRates.length - 1].term;
    }
    this.buildPlanCards();
    this.fetchQuotePreview();
    this.cdr.markForCheck();
  }

  /** Modules and hostel features the chosen plan adds to the core features, by display name. */
  get selectedPlanExtras(): { modules: string[]; features: string[] } {
    const row = this.availablePlans.find(p => p.packageId === this.selectedPackageId);
    const name = (list: ReadonlyArray<{ key: string; label: string }>) =>
      (k: string) => list.find(x => x.key === k)?.label ?? k;
    return {
      modules: (row?.modules ?? []).filter(k => !RETIRED_MODULES.includes(k)).map(name(PLAN_MODULES)),
      features: (row?.features ?? []).map(name(HOSTEL_FEATURES))
    };
  }

  get termOptionLabel(): string { return this.termOptions.find(t => t.term === this.selectedTerm)?.label ?? ''; }
  get selectedCard(): PlanCard | undefined { return this.planCards.find(c => c.packageId === this.selectedPackageId); }
  get selectedAddons(): ExtraWhatsappPack[] { return this.extraWhatsappPacks.filter(p => this.selectedAddonIds.includes(p.id)); }
  /** Billed beds: what the server uses; shown only to estimate while the exact price is unavailable. */
  get bedCount(): number { return this.usage?.meters.find(m => /bed/i.test(m.key))?.used ?? this.activeSubscription?.bedCapacity ?? 0; }
  get estimatedPlanAmount(): number { const c = this.selectedCard; return c?.termTotal != null ? c.termTotal * this.bedCount : 0; }
  get addonsBase(): number { return this.selectedAddons.reduce((t, p) => t + (p.price ?? 0), 0); }
  /** The server answered, but without add-on pricing (older build): paying would leave the packs out. */
  get addonsMissingFromQuote(): boolean { return this.selectedAddonIds.length > 0 && !!this.liveQuoteData && this.liveQuoteData.cartTotal === undefined; }
  get quoteAddOns(): ApiQuoteAddOn[] { return this.liveQuoteData?.addOns ?? []; }
  /** GST is shown only when the CEO saved a rate in System config; the server prices 0% otherwise. */
  get gstOn(): boolean { return (this.liveQuoteData?.gstRate ?? 0) > 0; }

  /** GST on the plan and on every add-on line. */
  get cartGst(): number { return (this.liveQuoteData?.gstAmount ?? 0) + this.quoteAddOns.reduce((t, a) => t + a.gstAmount, 0); }
  get cartTotal(): number { return this.liveQuoteData?.cartTotal ?? this.liveQuoteData?.payableAmount ?? 0; }
  inCart(pack: ExtraWhatsappPack): boolean { return this.selectedAddonIds.includes(pack.id); }
  toggleAddon(pack: ExtraWhatsappPack): void {
    this.selectedAddonIds = this.inCart(pack) ? this.selectedAddonIds.filter(id => id !== pack.id) : [...this.selectedAddonIds, pack.id];
    this.fetchQuotePreview();
  }
  trackPack(_: number, p: ExtraWhatsappPack): string { return p.id; }
  trackCard(_: number, c: PlanCard): string { return c.packageId; }
  trackTerm(_: number, t: { term: BillingTerm }): string { return t.term; }

  private termLabel(term: BillingTerm): string {
    return term === 'monthly' ? 'Monthly' : term === 'six_months' ? '6 months' : 'Yearly';
  }

  /** Term switcher and one card per plan, priced for the chosen term. Rebuilt when plans, term or add-ons change. */
  private buildPlanCards(): void {
    const order: BillingTerm[] = ['monthly', 'six_months', 'annual'];
    const terms = new Map<BillingTerm, number>();
    this.availablePlans.forEach(r => {
      const t = cycleToTerm(String(r.billingCycle));
      terms.set(t, Math.max(terms.get(t) ?? 0, r.discountPercentage ?? 0));
    });
    this.termOptions = order.filter(t => terms.has(t)).map(t => ({ term: t, label: this.termLabel(t), save: Math.round(terms.get(t)!) }));
    const label = (list: ReadonlyArray<{ key: string; label: string }>) => (k: string) => list.find(x => x.key === k)?.label ?? k;
    this.planCards = this.planChoices.map(c => {
      const rows = this.availablePlans.filter(r => r.packageId === c.packageId);
      const row = rows.find(r => cycleToTerm(String(r.billingCycle)) === this.selectedTerm);
      return {
        packageId: c.packageId,
        name: c.packageName,
        perBedMonthly: row?.pricePerBedPerMonth ?? null,
        termTotal: row ? row.pricePerBedForTerm : null,
        months: row?.termMonths ?? 0,
        whatsapp: rows[0]?.whatsappMessagesPerBed ?? null,
        modules: (rows[0]?.modules ?? []).filter(k => !RETIRED_MODULES.includes(k)).map(label(PLAN_MODULES)),
        features: (rows[0]?.features ?? []).map(label(HOSTEL_FEATURES)),
        current: String(this.activeSubscription?.packageId ?? '') === c.packageId
      };
    });
  }

  get selectedPlanName(): string {
    return this.planChoices.find(p => p.packageId === this.selectedPackageId)?.packageName || '';
  }

  get selectedRate(): PerBedPricingRule | undefined {
    return this.perBedRates.find(r => r.term === this.selectedTerm);
  }

  /** Human text for the quote's change type. */
  get changeTypeText(): string {
    const q = this.liveQuoteData;
    if (!q) return '';
    switch ((q.changeType || '').toUpperCase()) {
      case 'UPGRADE':
        return 'Upgrade — applies immediately. Unused days of your current plan are credited.';
      case 'DOWNGRADE':
        return `Downgrade — takes effect at the end of your current term (from ${q.billingStartDate}).`;
      case 'RENEWAL':
        return `Renewal — the new term starts on ${q.billingStartDate}.`;
      default:
        return 'New subscription — starts today.';
    }
  }

  get isDowngrade(): boolean {
    return (this.liveQuoteData?.changeType || '').toUpperCase() === 'DOWNGRADE';
  }

  /**
   * API 2: Price quote preview (POST /subscriptioncore/subscriptions/quote).
   * No bedCount is sent, so the backend uses the real bed count — the same amount the purchase charges.
   */
  fetchQuotePreview(): void {
    if (!this.selectedPackageId) {
      this.liveQuoteData = null;
      return;
    }
    const cycle = termToCycle(this.selectedTerm);
    const pkgId = this.selectedPackageId;

    this.isLoadingQuote = true;
    this.quoteError = '';
    this.cdr.markForCheck();

    this.subscriptionService.getSubscriptionQuoteFromApi(pkgId, cycle, undefined, this.selectedAddonIds).subscribe(res => {
      // Ignore a late answer for a plan/term that is no longer selected.
      if (pkgId !== this.selectedPackageId || cycle !== termToCycle(this.selectedTerm)) return;
      this.isLoadingQuote = false;
      this.liveQuoteData = res && res.success && res.data ? res.data : null;
      if (!this.liveQuoteData) this.quoteError = res?.message || 'The price could not be loaded.';
      this.cdr.markForCheck();
    });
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

  /** Monthly price for a given bed count under a given billing term of the selected plan (before minimum billing and GST). */
  priceForBeds(beds: number, term: BillingTerm): number | null {
    const price = this.rateFor(term);
    return price === null ? null : beds * price;
  }

  /** Null when the selected plan does not offer that term. */
  rateFor(term: BillingTerm): number | null {
    return this.perBedRates.find(r => r.term === term)?.pricePerBedMonthly ?? null;
  }

  setTerm(term: BillingTerm): void {
    this.selectedTerm = term;
    this.buildPlanCards();
    this.fetchQuotePreview();
    this.cdr.markForCheck();
  }

  toggleWhatsappDetails(): void {
    this.showWhatsappDetails = !this.showWhatsappDetails;
    this.cdr.markForCheck();
  }

  private onPlanApplied(message: string): void {
    this.upgradeSuccess = true;
    this.selectedAddonIds = [];
    this.paymentPending = false;
    this.subscriptionService.invalidatePlanStatus();
    this.featureService.load().subscribe({ error: () => undefined }); // side menu follows the new plan
    window.dispatchEvent(new Event('branchConfigChanged')); // the Branches menu follows its location limit
    this.loadCurrentPlan();
    this.loadUsage();
    this.fetchQuotePreview();
    this.apiService.openSnackBar(message, 'SUCCESS');
  }

  /**
   * Self-Service Upgrade & Payment Flow:
   * 1. POST /subscriptioncore/subscriptions/create for the selected plan and term
   * 2. payment == null: fully covered by credit, already applied — done
   * 3. otherwise open Razorpay Checkout, then POST /subscriptions/payments/verify
   *    (status SUCCESS = applied, PENDING = the webhook will confirm the capture)
   */
  async onUpgradePerBed(): Promise<void> {
    if (this.isProcessing || !this.selectedPackageId) return;
    this.isProcessing = true;
    this.upgradeSuccess = false;
    this.paymentPending = false;
    this.cdr.markForCheck();

    const cycle = termToCycle(this.selectedTerm);
    const pkgId = this.selectedPackageId;
    const downgrade = this.isDowngrade;
    const quoteStart = this.liveQuoteData?.billingStartDate || '';

    this.subscriptionService.createSubscriptionSelfServiceApi(pkgId, cycle, this.selectedAddonIds).subscribe({
      next: async (res) => {
        if (!res || !res.success || !res.data) {
          // The global interceptor already shows the backend message for success:false.
          this.isProcessing = false;
          this.apiService.openSnackBar(res?.message || 'Subscription creation failed.', 'ERROR');
          this.cdr.markForCheck();
          return;
        }

        const paymentData = res.data.payment;
        // A downgrade starts at the end of the term: show "Scheduled from <date>".
        const created = res.data.subscription;
        const scheduledFrom = created?.scheduledStartDate || quoteStart || created?.billingStartDate || '';
        if (!paymentData) {
          this.isProcessing = false;
          this.onPlanApplied(downgrade
            ? `Plan change saved. Scheduled from ${scheduledFrom}.`
            : 'Plan changed. The amount was fully covered by your unused-days credit.');
          this.cdr.markForCheck();
          return;
        }

        try {
          const paymentResult = await this.paymentService.openRazorpayCheckout({
            orderId: paymentData.orderId,
            razorpayKey: paymentData.razorpayKey,
            amount: paymentData.amount,
            currency: paymentData.currency || 'INR',
            description: `OneHostel ${this.liveQuoteData?.packageName || this.selectedPlanName || 'Subscription'}${this.selectedAddonIds.length ? ' + ' + this.selectedAddonIds.length + ' add-on pack(s)' : ''}`
          });

          if (paymentResult && paymentResult.status === 'SUCCESS') {
            const verifyRes = await firstValueFrom(this.subscriptionService.verifySubscriptionPaymentApi(
              paymentResult.razorpay_order_id || paymentData.orderId,
              paymentResult.razorpay_payment_id,
              paymentResult.razorpay_signature
            ));

            const status = (verifyRes?.data?.status || '').toUpperCase();
            if (verifyRes && verifyRes.success && status === 'PENDING') {
              this.paymentPending = true;
              this.apiService.openSnackBar(
                'Payment received and awaiting confirmation from the bank. Your plan will update shortly.',
                'INFO'
              );
            } else if (verifyRes && verifyRes.success) {
              this.onPlanApplied(downgrade
                ? `Payment successful. Your new plan is scheduled from ${scheduledFrom}.`
                : 'Subscription updated and activated successfully!');
            } else {
              this.apiService.openSnackBar(
                verifyRes?.message || 'Payment verification failed. Please contact support.',
                'ERROR'
              );
            }
          }
        } catch (payErr: any) {
          if (payErr?.status === 'CANCELLED') {
            this.apiService.openSnackBar('Payment was cancelled.', 'WARN');
          } else {
            this.apiService.openSnackBar(payErr?.message || 'Payment process failed.', 'ERROR');
          }
        } finally {
          this.isProcessing = false;
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        this.isProcessing = false;
        this.apiService.openSnackBar(err?.error?.message || 'Subscription upgrade failed. Please try again.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/core/dashboard']);
  }
}
