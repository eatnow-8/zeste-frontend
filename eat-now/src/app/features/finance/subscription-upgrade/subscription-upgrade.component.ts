import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { PaymentService } from '../../../shared/services/payment.service';
import {
  SubscriptionService,
  ActiveSubscription,
  BillingTerm,
  PER_BED_RATES,
  MINIMUM_BILLING_MONTHLY,
  WHATSAPP_MESSAGES_PER_BED,
  EXTRA_WHATSAPP_PACKS,
  WHATSAPP_USAGE_BREAKDOWN,
  ALL_INCLUDED_FEATURES,
  ExtraWhatsappPack,
  PerBedPricingRule,
  ApiAvailablePlan,
  ApiSubscriptionQuoteResponseData
} from '../services/subscription.service';
import { SubscriptionPackage } from '../subscription-packages/subscription-packages.component';

@Component({
  selector: 'app-subscription-upgrade',
  templateUrl: './subscription-upgrade.component.html',
  styleUrls: ['./subscription-upgrade.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionUpgradeComponent implements OnInit, OnDestroy {
  // Per-Bed Calculator Inputs
  bedCapacity: number = 100;
  selectedTerm: BillingTerm = 'annual'; // Default 1 Year Plan (Best Offer)
  presetBedOptions: number[] = [25, 50, 100, 150, 300, 500];

  // State
  isProcessing = false;
  isLoadingQuote = false;
  upgradeSuccess = false;
  purchasingPackId: string | null = null;
  showWhatsappDetails = false;

  // Live API Quote Data & Available Plans
  liveQuoteData: ApiSubscriptionQuoteResponseData | null = null;
  availablePlans: ApiAvailablePlan[] = [];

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

  packages: SubscriptionPackage[] = [];
  activeSubscription: ActiveSubscription | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private subscriptionService: SubscriptionService,
    private paymentService: PaymentService,
    private apiService: ApiService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Dashboard', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Subscription', url: '/core/finance/subscription-packages' },
      { label: 'Per-Bed Plans', url: '/core/finance/subscription-upgrade' }
    ]);

    // 0. Fetch current subscription and quota balance (POST /subscriptioncore/subscriptions/current)
    this.subscriptionService.fetchCurrentSubscriptionFromApi().subscribe();

    this.subscriptionService.packages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(pkgs => {
        this.packages = pkgs.filter(p => p.isActive);
        this.cdr.markForCheck();
        this.fetchQuotePreview();
      });

    this.subscriptionService.activeSubscription$
      .pipe(takeUntil(this.destroy$))
      .subscribe(sub => {
        this.activeSubscription = sub;
        if (sub && sub.bedCapacity) {
          this.bedCapacity = sub.bedCapacity;
          this.selectedTerm = sub.billingTerm || 'annual';
        }
        this.cdr.markForCheck();
      });

    // 1. Fetch available plans from API (POST /subscriptioncore/plans/available)
    this.subscriptionService.fetchAvailablePlansFromApi().subscribe(res => {
      if (res && res.success && Array.isArray(res.data) && res.data.length > 0) {
        this.availablePlans = res.data;
        this.perBedRates = res.data.map(plan => {
          const cycleUpper = (plan.billingCycle || '').toUpperCase();
          let term: BillingTerm = 'monthly';
          if (cycleUpper === 'YEARLY' || cycleUpper === 'ANNUAL') term = 'annual';
          else if (cycleUpper === 'SIX_MONTHS' || cycleUpper === '6MONTHS') term = 'six_months';

          return {
            term: term,
            label: plan.termMonths === 12 ? '1 Year Plan (Best Offer)' : plan.termMonths === 6 ? '6 Months Plan' : 'Monthly Plan',
            pricePerBedMonthly: plan.pricePerBedPerMonth,
            months: plan.termMonths,
            discountText: plan.discountPercentage > 0 ? `Save ~${Math.round(plan.discountPercentage)}%` : 'Standard pricing'
          };
        });
        this.fetchQuotePreview();
      } else {
        this.availablePlans = [];
        this.perBedRates = [];
      }
      this.cdr.markForCheck();
    });

    // 2. Fetch extra WhatsApp add-on packs (POST /subscriptioncore/packages/addons/available)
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

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Calculated Pricing Fallback Getter
  get currentCalc() {
    return this.subscriptionService.calculatePerBedPrice(this.bedCapacity, this.selectedTerm);
  }

  /**
   * API 2: Price quote preview (POST /subscriptioncore/subscriptions/quote)
   */
  fetchQuotePreview(): void {
    const cycle = this.selectedTerm === 'annual' ? 'YEARLY' : this.selectedTerm === 'six_months' ? 'SIX_MONTHS' : 'MONTHLY';
    const pkgId = this.availablePlans[0]?.packageId || this.packages[0]?.apiId || (this.packages[0]?.id ? String(this.packages[0].id) : '66f1default');

    this.isLoadingQuote = true;
    this.cdr.markForCheck();

    this.subscriptionService.getSubscriptionQuoteFromApi(pkgId, cycle, this.bedCapacity).subscribe(res => {
      this.isLoadingQuote = false;
      if (res && res.success && res.data) {
        this.liveQuoteData = res.data;
      }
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

  /** Monthly price for a given bed count under a given billing term */
  priceForBeds(beds: number, term: BillingTerm): number {
    return this.subscriptionService.calculatePerBedPrice(beds, term).effectiveMonthly;
  }

  setPresetBeds(beds: number): void {
    this.bedCapacity = beds;
    this.fetchQuotePreview();
    this.cdr.markForCheck();
  }

  onBedInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let val = parseInt(input.value, 10);
    if (isNaN(val) || val < 25) val = 25;
    this.bedCapacity = val;
    this.fetchQuotePreview();
    this.cdr.markForCheck();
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

  /**
   * Self-Service Upgrade & Payment Flow:
   * 1. Call POST /subscriptioncore/subscriptions/create
   * 2. Open Razorpay Checkout with returned payment orderId & key
   * 3. On success, call POST /subscriptioncore/subscriptions/payments/verify
   * 4. Refresh current subscription status (ACTIVE)
   */
  async onUpgradePerBed(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;
    this.upgradeSuccess = false;
    this.cdr.markForCheck();

    const cycle = this.selectedTerm === 'annual' ? 'YEARLY' : this.selectedTerm === 'six_months' ? 'SIX_MONTHS' : 'MONTHLY';
    const pkgId = this.availablePlans[0]?.packageId || this.liveQuoteData?.packageId || this.packages[0]?.apiId || (this.packages[0]?.id ? String(this.packages[0].id) : '66f1default');

    this.subscriptionService.createSubscriptionSelfServiceApi(pkgId, cycle).subscribe({
      next: async (res) => {
        if (res && res.success && res.data?.payment) {
          const paymentData = res.data.payment;
          try {
            // Open Razorpay Checkout Modal
            const paymentResult = await this.paymentService.openRazorpayCheckout({
              orderId: paymentData.orderId,
              razorpayKey: paymentData.razorpayKey,
              amount: paymentData.amount,
              currency: paymentData.currency || 'INR',
              description: `OneHostel ${this.liveQuoteData?.packageName || 'Subscription Upgrade'}`
            });

            if (paymentResult && paymentResult.status === 'SUCCESS') {
              // Verify Payment Client-side Callback (POST /subscriptioncore/subscriptions/payments/verify)
              const verifyRes = await this.subscriptionService.verifySubscriptionPaymentApi(
                paymentResult.razorpay_order_id || paymentData.orderId,
                paymentResult.razorpay_payment_id,
                paymentResult.razorpay_signature
              ).toPromise();

              if (verifyRes && verifyRes.success) {
                this.upgradeSuccess = true;
                this.subscriptionService.fetchCurrentSubscriptionFromApi().subscribe();
                this.apiService.openSnackBar(
                  'Subscription upgraded and activated successfully!',
                  'SUCCESS',
                  5000
                );
              } else {
                this.apiService.openSnackBar(
                  verifyRes?.message || 'Payment verification failed. Please contact support.',
                  'ERROR'
                );
              }
            }
          } catch (payErr: any) {
            console.error('Razorpay payment error or cancellation:', payErr);
            if (payErr?.status === 'CANCELLED') {
              this.apiService.openSnackBar('Payment was cancelled.', 'WARN');
            } else {
              this.apiService.openSnackBar(payErr?.message || 'Payment process failed.', 'ERROR');
            }
          } finally {
            this.isProcessing = false;
            this.cdr.markForCheck();
          }
        } else {
          this.isProcessing = false;
          this.apiService.openSnackBar(res?.message || 'Subscription creation failed.', 'ERROR');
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
          this.apiService.openSnackBar(res?.message || 'Only paid subscribers with active subscriptions can purchase WhatsApp add-on packs.', 'ERROR');
          this.cdr.markForCheck();
          return;
        }

        const paymentData = res.data;

        try {
          // Trigger Razorpay payment popup
          const payResp = await this.paymentService.openRazorpayCheckout({
            orderId: paymentData.orderId,
            razorpayKey: paymentData.razorpayKey,
            amount: paymentData.amount,
            currency: paymentData.currency || 'INR',
            description: `WhatsApp Add-on: ${pack.name} (+${pack.messages} Messages)`
          });

          if (payResp && payResp.status === 'SUCCESS') {
            // Verify Payment (POST /subscriptioncore/subscriptions/payments/verify)
            const verifyRes = await this.subscriptionService.verifySubscriptionPaymentApi(
              payResp.razorpay_order_id,
              payResp.razorpay_payment_id,
              payResp.razorpay_signature
            ).toPromise();

            if (verifyRes && verifyRes.success) {
              this.subscriptionService.fetchCurrentSubscriptionFromApi().subscribe();
              this.apiService.openSnackBar(
                `Purchased ${pack.name} (+${pack.messages.toLocaleString()} WhatsApp Messages) successfully!`,
                'SUCCESS',
                4000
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
