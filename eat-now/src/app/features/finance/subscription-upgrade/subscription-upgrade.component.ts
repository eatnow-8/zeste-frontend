import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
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
  PerBedPricingRule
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
  presetBedOptions: number[] = [50, 100, 150, 300, 500];

  // State
  isProcessing = false;
  upgradeSuccess = false;
  purchasingPackId: string | null = null;
  showWhatsappDetails = false;

  // Data references from service
  perBedRates: PerBedPricingRule[] = PER_BED_RATES;
  extraWhatsappPacks: ExtraWhatsappPack[] = EXTRA_WHATSAPP_PACKS;
  whatsappBreakdown = WHATSAPP_USAGE_BREAKDOWN;
  includedFeatures: string[] = ALL_INCLUDED_FEATURES;
  minimumBillingMonthly = MINIMUM_BILLING_MONTHLY;
  whatsappMessagesPerBed = WHATSAPP_MESSAGES_PER_BED;
  exampleBedCapacities = [50, 100, 150, 300, 500];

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

    this.subscriptionService.packages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(pkgs => {
        this.packages = pkgs.filter(p => p.isActive);
        this.cdr.markForCheck();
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
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // Calculated Pricing Getter
  get currentCalc() {
    return this.subscriptionService.calculatePerBedPrice(this.bedCapacity, this.selectedTerm);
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

  setPresetBeds(beds: number): void {
    this.bedCapacity = beds;
    this.cdr.markForCheck();
  }

  onBedInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let val = parseInt(input.value, 10);
    if (isNaN(val) || val < 1) val = 1;
    this.bedCapacity = val;
    this.cdr.markForCheck();
  }

  setTerm(term: BillingTerm): void {
    this.selectedTerm = term;
    this.cdr.markForCheck();
  }

  toggleWhatsappDetails(): void {
    this.showWhatsappDetails = !this.showWhatsappDetails;
    this.cdr.markForCheck();
  }

  onUpgradePerBed(): void {
    if (this.isProcessing) return;
    this.isProcessing = true;
    this.upgradeSuccess = false;
    this.cdr.markForCheck();

    this.subscriptionService.upgradePerBedSubscription(this.bedCapacity, this.selectedTerm).subscribe({
      next: (res) => {
        this.isProcessing = false;
        if (res.success) {
          this.upgradeSuccess = true;
          this.apiService.openSnackBar(
            `Subscription updated to ${this.bedCapacity} Beds (${this.selectedTerm === 'annual' ? '1 Year' : this.selectedTerm === 'six_months' ? '6 Months' : 'Monthly'})!`,
            'SUCCESS',
            4000
          );
        } else {
          this.apiService.openSnackBar('Subscription update failed. Please try again.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isProcessing = false;
        this.apiService.openSnackBar('Subscription update failed. Please try again.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  onBuyAddonPack(pack: ExtraWhatsappPack): void {
    if (this.purchasingPackId) return;
    this.purchasingPackId = pack.id;
    this.cdr.markForCheck();

    this.subscriptionService.purchaseExtraWhatsappPack(pack).subscribe({
      next: (res) => {
        this.purchasingPackId = null;
        if (res.success) {
          this.apiService.openSnackBar(
            `Purchased ${pack.name} (+${pack.messages.toLocaleString()} WhatsApp Messages) successfully!`,
            'SUCCESS',
            4000
          );
        } else {
          this.apiService.openSnackBar('Pack purchase failed. Please try again.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.purchasingPackId = null;
        this.apiService.openSnackBar('Pack purchase failed. Please try again.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/core/dashboard']);
  }
}
