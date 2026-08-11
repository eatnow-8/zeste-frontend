import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { SubscriptionPackage } from '../subscription-packages/subscription-packages.component';

export type BillingTerm = 'monthly' | 'six_months' | 'annual';

export interface PerBedPricingRule {
  term: BillingTerm;
  label: string;
  pricePerBedMonthly: number;
  months: number;
  discountText: string;
}

export interface ExtraWhatsappPack {
  id: string;
  name: string;
  messages: number;
  price: number;
}

export interface ActiveSubscription {
  packageId?: number;
  packageName: string;
  planType: 'per_bed' | 'fixed' | 'free';
  billingTerm: BillingTerm;
  bedCapacity: number;
  monthlyPerBedRate: number;
  monthlyPrice: number;
  totalBilledAmount: number;
  includedWhatsappMessages: number;
  extraWhatsappPacks?: ExtraWhatsappPack[];
  totalWhatsappQuota?: number;
  startDate: string;
  nextBillingDate?: string;
  status: 'active' | 'trial' | 'expired' | 'cancelled';
}

export const PER_BED_RATES: PerBedPricingRule[] = [
  { term: 'monthly', label: 'Monthly Plan', pricePerBedMonthly: 25, months: 1, discountText: 'Standard pricing' },
  { term: 'six_months', label: '6 Months Plan', pricePerBedMonthly: 22, months: 6, discountText: 'Save ~12%' },
  { term: 'annual', label: '1 Year Plan (Best Offer)', pricePerBedMonthly: 20, months: 12, discountText: 'Save 20%' }
];

export const MINIMUM_BILLING_MONTHLY = 999;
export const WHATSAPP_MESSAGES_PER_BED = 20;

export const EXTRA_WHATSAPP_PACKS: ExtraWhatsappPack[] = [
  { id: 'pack-a', name: 'Pack A', messages: 1000, price: 600 },
  { id: 'pack-b', name: 'Pack B', messages: 5000, price: 2500 },
  { id: 'pack-c', name: 'Pack C', messages: 10000, price: 4500 }
];

export const WHATSAPP_USAGE_BREAKDOWN = [
  { type: 'Before Due Reminders', count: 3, note: '3 messages per tenant' },
  { type: 'Due Date Reminder', count: 1, note: '1 message per tenant' },
  { type: 'After Due Reminders', count: 3, note: '3 messages (recommended safe limit)' },
  { type: 'Payment Confirmation / Invoice', count: 1, note: '1 message per tenant' },
  { type: 'Announcements (Weekly 2)', count: 8, note: '8 messages per tenant' },
  { type: 'Complaint Update / Alert', count: 1, note: '1 message per tenant' },
  { type: 'Buffer / Extra System Notifications', count: 3, note: '3 messages per tenant' }
];

export const ALL_INCLUDED_FEATURES = [
  'Property/Floor/Room Configuration',
  'Bed Allocation & Tenant Management',
  'Staff Onboarding & Role Management',
  'Complaints & Helpdesk Module',
  'Announcements & Notices Module',
  'Rent Collection & Due Management',
  'Payment Tracking & Gateway Integration',
  'Invoice Generation & WhatsApp Invoice Sending',
  'Tenant Mobile App Access',
  'Multi-Branch Support (As per customer plan)'
];

const INITIAL_PACKAGES: SubscriptionPackage[] = [
  {
    id: 1,
    name: 'Starter (Per Bed)',
    description: 'Entry per-bed plan for small to medium hostels.',
    planType: 'paid',
    packageType: 'standard',
    currency: 'INR',
    monthlyPrice: 1250,
    annualPrice: 12000,
    lifetimePrice: null,
    trialDays: 14,
    recommended: false,
    isPrivate: false,
    isActive: true,
    isDefault: false,
    modules: [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'branches', label: 'Branches Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'staff', label: 'Staff Management', included: true },
      { key: 'tenants', label: 'Tenant Management', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: true },
      { key: 'expenses', label: 'Expenses Management', included: false },
      { key: 'online-pay', label: 'Online Payments', included: true },
      { key: 'announcements', label: 'Notice & Announcements', included: true },
      { key: 'complaints', label: 'Complaints & Support', included: true },
      { key: 'tenant-mobile-app', label: 'Tenant Mobile App Access', included: true },
      { key: 'visitors', label: 'Visitor Log', included: false },
      { key: 'maintenance', label: 'Maintenance Tickets', included: false },
      { key: 'mess', label: 'Mess / Canteen', included: false },
      { key: 'inventory', label: 'Inventory Control', included: false },
      { key: 'purchase-orders', label: 'Purchase Orders & Vendors', included: false },
      { key: 'communication', label: 'Communication Templates', included: false },
      { key: 'notifications', label: 'Notifications Center', included: true },
      { key: 'whatsapp-notifications', label: 'WhatsApp Notifications', included: true },
      { key: 'uam', label: 'IAM & Access Control', included: false },
      { key: 'reports', label: 'Reports & Analytics', included: true },
      { key: 'payment-integrations', label: 'Payment Integrations', included: true },
      { key: 'sms-integrations', label: 'SMS Integrations', included: false },
    ],
  },
  {
    id: 2,
    name: 'Growth (Per Bed)',
    description: 'Recommended for growing hostels and PG chains.',
    planType: 'paid',
    packageType: 'standard',
    currency: 'INR',
    monthlyPrice: 2500,
    annualPrice: 24000,
    lifetimePrice: null,
    trialDays: 14,
    recommended: true,
    isPrivate: false,
    isActive: true,
    isDefault: true,
    modules: [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'branches', label: 'Branches Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'staff', label: 'Staff Management', included: true },
      { key: 'tenants', label: 'Tenant Management', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: true },
      { key: 'expenses', label: 'Expenses Management', included: true },
      { key: 'online-pay', label: 'Online Payments', included: true },
      { key: 'announcements', label: 'Notice & Announcements', included: true },
      { key: 'complaints', label: 'Complaints & Support', included: true },
      { key: 'tenant-mobile-app', label: 'Tenant Mobile App Access', included: true },
      { key: 'visitors', label: 'Visitor Log', included: true },
      { key: 'maintenance', label: 'Maintenance Tickets', included: true },
      { key: 'mess', label: 'Mess / Canteen', included: false },
      { key: 'inventory', label: 'Inventory Control', included: false },
      { key: 'purchase-orders', label: 'Purchase Orders & Vendors', included: false },
      { key: 'communication', label: 'Communication Templates', included: false },
      { key: 'notifications', label: 'Notifications Center', included: true },
      { key: 'whatsapp-notifications', label: 'WhatsApp Notifications', included: true },
      { key: 'uam', label: 'IAM & Access Control', included: false },
      { key: 'reports', label: 'Reports & Analytics', included: true },
      { key: 'payment-integrations', label: 'Payment Integrations', included: true },
      { key: 'sms-integrations', label: 'SMS Integrations', included: true },
    ],
  },
  {
    id: 3,
    name: 'Ultimate Access (Per Bed)',
    description: 'Complete enterprise features with unlimited support.',
    planType: 'paid',
    packageType: 'custom',
    currency: 'INR',
    monthlyPrice: 6000,
    annualPrice: 60000,
    lifetimePrice: null,
    trialDays: 30,
    recommended: false,
    isPrivate: false,
    isActive: true,
    isDefault: false,
    modules: [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'branches', label: 'Branches Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'staff', label: 'Staff Management', included: true },
      { key: 'tenants', label: 'Tenant Management', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: true },
      { key: 'expenses', label: 'Expenses Management', included: true },
      { key: 'online-pay', label: 'Online Payments', included: true },
      { key: 'announcements', label: 'Notice & Announcements', included: true },
      { key: 'complaints', label: 'Complaints & Support', included: true },
      { key: 'tenant-mobile-app', label: 'Tenant Mobile App Access', included: true },
      { key: 'visitors', label: 'Visitor Log', included: true },
      { key: 'maintenance', label: 'Maintenance Tickets', included: true },
      { key: 'mess', label: 'Mess / Canteen', included: true },
      { key: 'inventory', label: 'Inventory Control', included: true },
      { key: 'purchase-orders', label: 'Purchase Orders & Vendors', included: true },
      { key: 'communication', label: 'Communication Templates', included: true },
      { key: 'notifications', label: 'Notifications Center', included: true },
      { key: 'whatsapp-notifications', label: 'WhatsApp Notifications', included: true },
      { key: 'uam', label: 'IAM & Access Control', included: true },
      { key: 'reports', label: 'Reports & Analytics', included: true },
      { key: 'payment-integrations', label: 'Payment Integrations', included: true },
      { key: 'sms-integrations', label: 'SMS Integrations', included: true },
    ],
  },
];

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private packagesSubject = new BehaviorSubject<SubscriptionPackage[]>([...INITIAL_PACKAGES]);
  packages$ = this.packagesSubject.asObservable();

  private activeSubscriptionSubject = new BehaviorSubject<ActiveSubscription>({
    packageName: 'Growth (100 Beds)',
    planType: 'per_bed',
    billingTerm: 'annual',
    bedCapacity: 100,
    monthlyPerBedRate: 20,
    monthlyPrice: 2000,
    totalBilledAmount: 24000,
    includedWhatsappMessages: 2000,
    extraWhatsappPacks: [],
    totalWhatsappQuota: 2000,
    startDate: new Date().toISOString(),
    status: 'active',
  });
  activeSubscription$ = this.activeSubscriptionSubject.asObservable();

  getPackages(): SubscriptionPackage[] {
    return this.packagesSubject.value;
  }

  getActiveSubscription(): ActiveSubscription {
    return this.activeSubscriptionSubject.value;
  }

  calculatePerBedPrice(bedCount: number, term: BillingTerm) {
    const beds = Math.max(1, bedCount || 1);
    const rule = PER_BED_RATES.find(r => r.term === term) || PER_BED_RATES[0];
    const rawMonthly = beds * rule.pricePerBedMonthly;
    const isMinRuleApplied = rawMonthly < MINIMUM_BILLING_MONTHLY;
    const effectiveMonthly = Math.max(MINIMUM_BILLING_MONTHLY, rawMonthly);
    const totalBilled = effectiveMonthly * rule.months;
    const whatsappQuota = beds * WHATSAPP_MESSAGES_PER_BED;

    return {
      rule,
      bedCount: beds,
      pricePerBedMonthly: rule.pricePerBedMonthly,
      rawMonthly,
      isMinRuleApplied,
      effectiveMonthly,
      totalBilled,
      months: rule.months,
      whatsappQuota
    };
  }

  savePackage(pkg: SubscriptionPackage): void {
    const current = [...this.packagesSubject.value];
    const idx = current.findIndex(p => p.id === pkg.id);
    if (idx >= 0) {
      current[idx] = { ...pkg };
    } else {
      const maxId = current.reduce((m, p) => Math.max(m, p.id), 0);
      current.push({ ...pkg, id: maxId + 1 });
    }
    this.packagesSubject.next(current);
  }

  deletePackage(id: number): void {
    this.packagesSubject.next(this.packagesSubject.value.filter(p => p.id !== id));
  }

  upgradePerBedSubscription(bedCapacity: number, term: BillingTerm): Observable<{ success: boolean }> {
    const calc = this.calculatePerBedPrice(bedCapacity, term);
    const now = new Date();
    const nextBilling = new Date(now);
    nextBilling.setMonth(nextBilling.getMonth() + calc.months);

    const currentPacks = this.activeSubscriptionSubject.value.extraWhatsappPacks || [];
    const extraMessagesSum = currentPacks.reduce((sum, p) => sum + p.messages, 0);

    this.activeSubscriptionSubject.next({
      packageName: `Per-Bed Plan (${calc.bedCount} Beds)`,
      planType: 'per_bed',
      billingTerm: term,
      bedCapacity: calc.bedCount,
      monthlyPerBedRate: calc.pricePerBedMonthly,
      monthlyPrice: calc.effectiveMonthly,
      totalBilledAmount: calc.totalBilled,
      includedWhatsappMessages: calc.whatsappQuota,
      extraWhatsappPacks: currentPacks,
      totalWhatsappQuota: calc.whatsappQuota + extraMessagesSum,
      startDate: now.toISOString(),
      nextBillingDate: nextBilling.toISOString(),
      status: 'active',
    });

    return of({ success: true }).pipe(delay(800));
  }

  purchaseExtraWhatsappPack(pack: ExtraWhatsappPack): Observable<{ success: boolean }> {
    const currentSub = { ...this.activeSubscriptionSubject.value };
    const packs = [...(currentSub.extraWhatsappPacks || []), pack];
    const extraSum = packs.reduce((sum, p) => sum + p.messages, 0);

    currentSub.extraWhatsappPacks = packs;
    currentSub.totalWhatsappQuota = currentSub.includedWhatsappMessages + extraSum;

    this.activeSubscriptionSubject.next(currentSub);
    return of({ success: true }).pipe(delay(600));
  }

  upgradeSubscription(packageId: number, billingCycle: 'monthly' | 'annual'): Observable<{ success: boolean }> {
    return this.upgradePerBedSubscription(100, billingCycle === 'annual' ? 'annual' : 'monthly');
  }
}
