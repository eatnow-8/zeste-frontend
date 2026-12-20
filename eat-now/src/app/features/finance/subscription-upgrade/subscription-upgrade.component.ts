import { FeatureService } from '../../../shared/services/feature.service';
import { AppConfigService } from '../../../shared/services/app-config.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject, firstValueFrom } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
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
  HOSTEL_FEATURES,
  PLAN_MODULES,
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

@Component({
  selector: 'app-subscription-upgrade',
  templateUrl: './subscription-upgrade.component.html',
  styleUrls: ['./subscription-upgrade.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionUpgradeComponent implements OnInit, OnDestroy {
  selectedTerm: BillingTerm = 'annual'; // Default 1 Year Plan (Best Offer)

  // State
  isProcessing = false;
  isLoadingQuote = false;
  upgradeSuccess = false;
  /** Set when a payment was authorised but not yet captured (verify returned PENDING). */
  paymentPending = false;
  purchasingPackId: string | null = null;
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
      .pipe(takeUntil(this.destroy$))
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
    this.fetchQuotePreview();
    this.cdr.markForCheck();
  }

  /** Modules and hostel features the chosen plan adds to the core features, by display name. */
  get selectedPlanExtras(): { modules: string[]; features: string[] } {
    const row = this.availablePlans.find(p => p.packageId === this.selectedPackageId);
    const name = (list: ReadonlyArray<{ key: string; label: string }>) =>
      (k: string) => list.find(x => x.key === k)?.label ?? k;
    return {
      modules: (row?.modules ?? []).map(name(PLAN_MODULES)),
      features: (row?.features ?? []).map(name(HOSTEL_FEATURES))
    };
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
    this.cdr.markForCheck();

    this.subscriptionService.getSubscriptionQuoteFromApi(pkgId, cycle).subscribe(res => {
      // Ignore a late answer for a plan/term that is no longer selected.
      if (pkgId !== this.selectedPackageId || cycle !== termToCycle(this.selectedTerm)) return;
      this.isLoadingQuote = false;
      this.liveQuoteData = res && res.success && res.data ? res.data : null;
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
  priceForBeds(beds: number, term: BillingTerm): number {
    const rate = this.perBedRates.find(r => r.term === term);
    return rate ? beds * rate.pricePerBedMonthly : this.subscriptionService.calculatePerBedPrice(beds, term).effectiveMonthly;
  }

  setTerm(term: BillingTerm): void {
    this.selectedTerm = term;
    this.fetchQuotePreview();
    this.cdr.markForCheck();
  }

  toggleWhatsappDetails(): void {
    this.showWhatsappDetails = !this.showWhatsappDetails;
    this.cdr.markForCheck();
  }

  private onPlanApplied(message: string): void {
    this.upgradeSuccess = true;
    this.paymentPending = false;
    this.subscriptionService.invalidatePlanStatus();
    this.featureService.load().subscribe({ error: () => undefined }); // side menu follows the new plan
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

    this.subscriptionService.createSubscriptionSelfServiceApi(pkgId, cycle).subscribe({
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
            description: `OneHostel ${this.liveQuoteData?.packageName || this.selectedPlanName || 'Subscription'}`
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

  onBuyAddonPack(pack: ExtraWhatsappPack): void {
    if (this.purchasingPackId) return;
    const targetPackId = pack.id;
    this.purchasingPackId = targetPackId;
    this.cdr.markForCheck();

    this.subscriptionService.purchaseAddonPackApi(targetPackId).subscribe({
      next: async (res) => {
        if (!res || !res.success || !res.data) {
          this.purchasingPackId = null;
          this.apiService.openSnackBar(res?.message || 'This add-on pack could not be purchased.', 'ERROR');
          this.cdr.markForCheck();
          return;
        }

        const paymentData = res.data;

        try {
          const payResp = await this.paymentService.openRazorpayCheckout({
            orderId: paymentData.orderId,
            razorpayKey: paymentData.razorpayKey,
            amount: paymentData.amount,
            currency: paymentData.currency || 'INR',
            description: `Message Add-on: ${pack.name} (+${pack.messages} Messages)`
          });

          if (payResp && payResp.status === 'SUCCESS') {
            const verifyRes = await firstValueFrom(this.subscriptionService.verifySubscriptionPaymentApi(
              payResp.razorpay_order_id || paymentData.orderId,
              payResp.razorpay_payment_id,
              payResp.razorpay_signature
            ));

            const status = (verifyRes?.data?.status || '').toUpperCase();
            if (verifyRes && verifyRes.success && status === 'PENDING') {
              this.apiService.openSnackBar(
                'Payment received and awaiting confirmation. The messages will be added shortly.',
                'INFO'
              );
            } else if (verifyRes && verifyRes.success) {
              this.loadCurrentPlan();
              this.loadUsage();
              this.apiService.openSnackBar(
                `Purchased ${pack.name} (+${pack.messages.toLocaleString()} messages) successfully!`,
                'SUCCESS'
              );
            } else {
              this.apiService.openSnackBar(verifyRes?.message || 'Add-on payment verification failed.', 'ERROR');
            }
          }
        } catch (payErr: any) {
          if (payErr?.status === 'CANCELLED') {
            this.apiService.openSnackBar('Add-on purchase cancelled.', 'WARN');
          } else {
            this.apiService.openSnackBar(payErr?.message || 'Add-on payment process failed.', 'ERROR');
          }
        } finally {
          this.purchasingPackId = null;
          this.cdr.markForCheck();
        }
      },
      error: (err) => {
        this.purchasingPackId = null;
        this.apiService.openSnackBar(err?.error?.message || 'Pack purchase failed. Please try again.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/core/dashboard']);
  }
}
