import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';

interface PlanFeature {
  label: string;
  included: boolean;
}

interface Plan {
  id: string;
  name: string;
  tagline: string;
  planType: 'free' | 'paid';
  monthlyPrice: number | null;
  annualPrice: number | null;
  recommended: boolean;
  isCurrent: boolean;
  badge?: string;
  features: PlanFeature[];
  ctaLabel: string;
}

@Component({
  selector: 'app-subscription-upgrade',
  templateUrl: './subscription-upgrade.component.html',
  styleUrls: ['./subscription-upgrade.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionUpgradeComponent implements OnInit {
  billingCycle: 'monthly' | 'annual' = 'monthly';
  selectedPlanId: string | null = null;
  isProcessing = false;

  readonly plans: Plan[] = [
    {
      id: 'starter',
      name: 'Starter',
      tagline: 'Perfect for getting started',
      planType: 'free',
      monthlyPrice: null,
      annualPrice: null,
      recommended: false,
      isCurrent: true,
      features: [
        { label: 'Hostel Management', included: true },
        { label: 'Room & Bed Allocation', included: true },
        { label: 'Basic Tenant Portal', included: true },
        { label: 'Reports & Analytics', included: true },
        { label: 'Fees & Invoicing', included: false },
        { label: 'Online Payments', included: false },
        { label: 'Inventory Management', included: false },
        { label: 'Mess / Canteen', included: false },
        { label: 'Priority Support', included: false },
      ],
      ctaLabel: 'Current Plan'
    },
    {
      id: 'growth',
      name: 'Growth',
      tagline: 'For growing hostels and PGs',
      planType: 'paid',
      monthlyPrice: 999,
      annualPrice: 9999,
      recommended: true,
      isCurrent: false,
      badge: 'Most Popular',
      features: [
        { label: 'Hostel Management', included: true },
        { label: 'Room & Bed Allocation', included: true },
        { label: 'Basic Tenant Portal', included: true },
        { label: 'Reports & Analytics', included: true },
        { label: 'Fees & Invoicing', included: true },
        { label: 'Online Payments', included: true },
        { label: 'Inventory Management', included: false },
        { label: 'Mess / Canteen', included: false },
        { label: 'Priority Support', included: true },
      ],
      ctaLabel: 'Upgrade to Growth'
    },
    {
      id: 'ultimate',
      name: 'Ultimate',
      tagline: 'Unlimited modules & premium support',
      planType: 'paid',
      monthlyPrice: 2499,
      annualPrice: 24999,
      recommended: false,
      isCurrent: false,
      badge: 'Best Value',
      features: [
        { label: 'Hostel Management', included: true },
        { label: 'Room & Bed Allocation', included: true },
        { label: 'Basic Tenant Portal', included: true },
        { label: 'Reports & Analytics', included: true },
        { label: 'Fees & Invoicing', included: true },
        { label: 'Online Payments', included: true },
        { label: 'Inventory Management', included: true },
        { label: 'Mess / Canteen', included: true },
        { label: 'Priority Support', included: true },
      ],
      ctaLabel: 'Upgrade to Ultimate'
    }
  ];

  constructor(private router: Router, private cdr: ChangeDetectorRef, private breadcrumbService: BreadcrumbService) {}

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Subscription', url: '/core/finance/subscription-packages' },
      { label: 'Upgrade Plan', url: '/core/finance/subscription-upgrade' }
    ]);
  }

  getPrice(plan: Plan): number | null {
    if (plan.planType === 'free') return null;
    return this.billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
  }

  getAnnualSavings(plan: Plan): number {
    if (!plan.monthlyPrice || !plan.annualPrice) return 0;
    return plan.monthlyPrice * 12 - plan.annualPrice;
  }

  selectPlan(plan: Plan): void {
    if (plan.isCurrent || this.isProcessing) return;
    this.selectedPlanId = plan.id;
    this.cdr.markForCheck();
  }

  onUpgrade(plan: Plan): void {
    if (plan.isCurrent || this.isProcessing) return;
    this.isProcessing = true;
    this.selectedPlanId = plan.id;
    this.cdr.markForCheck();
    // Navigate to billing or confirmation — placeholder for now
    setTimeout(() => {
      this.isProcessing = false;
      this.cdr.markForCheck();
    }, 1200);
  }

  goBack(): void {
    this.router.navigate(['/core/dashboard']);
  }

  setBillingCycle(cycle: 'monthly' | 'annual'): void {
    this.billingCycle = cycle;
    this.cdr.markForCheck();
  }
}
