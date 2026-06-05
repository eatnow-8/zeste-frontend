import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { ApiService } from '../../../common-library/services/api.service';
import { SubscriptionService, ActiveSubscription } from '../services/subscription.service';
import { SubscriptionPackage } from '../subscription-packages/subscription-packages.component';

@Component({
  selector: 'app-subscription-upgrade',
  templateUrl: './subscription-upgrade.component.html',
  styleUrls: ['./subscription-upgrade.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionUpgradeComponent implements OnInit, OnDestroy {
  billingCycle: 'monthly' | 'annual' = 'monthly';
  selectedPlanId: number | null = null;
  isProcessing = false;
  upgradeSuccess = false;

  packages: SubscriptionPackage[] = [];
  activeSubscription: ActiveSubscription | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private subscriptionService: SubscriptionService,
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Subscription', url: '/core/finance/subscription-packages' },
      { label: 'Upgrade Plan', url: '/core/finance/subscription-upgrade' }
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
        this.upgradeSuccess = false;
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  isCurrentPlan(pkg: SubscriptionPackage): boolean {
    return this.activeSubscription?.packageId === pkg.id;
  }

  getPrice(pkg: SubscriptionPackage): number | null {
    if (pkg.planType === 'free') return null;
    return this.billingCycle === 'annual' ? (pkg.annualPrice ?? null) : (pkg.monthlyPrice ?? null);
  }

  getAnnualSavings(pkg: SubscriptionPackage): number {
    if (!pkg.monthlyPrice || !pkg.annualPrice) return 0;
    return pkg.monthlyPrice * 12 - pkg.annualPrice;
  }

  getPlanIcon(pkg: SubscriptionPackage): string {
    if (pkg.planType === 'free') return 'bi-house-door';
    const paidPackages = this.packages.filter(p => p.planType === 'paid');
    const idx = paidPackages.indexOf(pkg);
    return idx === 0 ? 'bi-graph-up-arrow' : 'bi-gem';
  }

  getPlanIconClass(pkg: SubscriptionPackage): string {
    if (pkg.planType === 'free') return 'icon-free';
    const paidPackages = this.packages.filter(p => p.planType === 'paid');
    const idx = paidPackages.indexOf(pkg);
    return idx === 0 ? 'icon-growth' : 'icon-ultimate';
  }

  getCtaLabel(pkg: SubscriptionPackage): string {
    if (this.isCurrentPlan(pkg)) return 'Current Plan';
    if (pkg.planType === 'free') return 'Downgrade to Free';
    return `Upgrade to ${pkg.name}`;
  }

  selectPlan(pkg: SubscriptionPackage): void {
    if (this.isCurrentPlan(pkg) || this.isProcessing) return;
    this.selectedPlanId = pkg.id;
    this.cdr.markForCheck();
  }

  setBillingCycle(cycle: 'monthly' | 'annual'): void {
    this.billingCycle = cycle;
    this.cdr.markForCheck();
  }

  onUpgrade(pkg: SubscriptionPackage): void {
    if (this.isCurrentPlan(pkg) || this.isProcessing) return;
    this.isProcessing = true;
    this.selectedPlanId = pkg.id;
    this.upgradeSuccess = false;
    this.cdr.markForCheck();

    this.subscriptionService.upgradeSubscription(pkg.id, this.billingCycle).subscribe({
      next: (res) => {
        this.isProcessing = false;
        if (res.success) {
          this.upgradeSuccess = true;
          this.apiService.openSnackBar(`Successfully upgraded to ${pkg.name} plan!`, 'SUCCESS', 3000);
        } else {
          this.apiService.openSnackBar('Upgrade failed. Please try again.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.isProcessing = false;
        this.apiService.openSnackBar('Upgrade failed. Please try again.', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  goBack(): void {
    this.router.navigate(['/core/dashboard']);
  }
}
