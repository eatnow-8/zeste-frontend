import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import { SubscriptionPackage } from '../subscription-packages/subscription-packages.component';

export interface ActiveSubscription {
  packageId: number;
  packageName: string;
  billingCycle: 'monthly' | 'annual' | 'free';
  startDate: string;
  nextBillingDate?: string;
  status: 'active' | 'trial' | 'expired' | 'cancelled';
}

const INITIAL_PACKAGES: SubscriptionPackage[] = [
  {
    id: 1,
    name: 'Starter',
    description: 'Base access used when no package is selected.',
    planType: 'free',
    packageType: 'standard',
    currency: 'INR',
    monthlyPrice: null,
    annualPrice: null,
    lifetimePrice: null,
    trialDays: null,
    recommended: false,
    isPrivate: false,
    isActive: true,
    isDefault: true,
    modules: [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: false },
      { key: 'online-pay', label: 'Online Payments', included: false },
      { key: 'reports', label: 'Reports & Analytics', included: true },
    ],
  },
  {
    id: 2,
    name: 'Growth',
    description: 'For growing hostels and PGs.',
    planType: 'paid',
    packageType: 'standard',
    currency: 'INR',
    monthlyPrice: 999,
    annualPrice: 9999,
    lifetimePrice: null,
    trialDays: 14,
    recommended: true,
    isPrivate: false,
    isActive: true,
    isDefault: false,
    modules: [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: true },
      { key: 'online-pay', label: 'Online Payments', included: true },
      { key: 'visitors', label: 'Visitor Log', included: true },
      { key: 'maintenance', label: 'Maintenance Tickets', included: true },
      { key: 'reports', label: 'Reports & Analytics', included: true },
    ],
  },
  {
    id: 3,
    name: 'Ultimate Access',
    description: 'Unlimited modules and premium support.',
    planType: 'paid',
    packageType: 'custom',
    currency: 'INR',
    monthlyPrice: 2499,
    annualPrice: 24999,
    lifetimePrice: 79999,
    trialDays: 30,
    recommended: false,
    isPrivate: false,
    isActive: true,
    isDefault: false,
    modules: [
      { key: 'hostel', label: 'Hostel Management', included: true },
      { key: 'rooms', label: 'Room & Bed Allocation', included: true },
      { key: 'fees', label: 'Fees & Invoicing', included: true },
      { key: 'online-pay', label: 'Online Payments', included: true },
      { key: 'maintenance', label: 'Maintenance Tickets', included: true },
      { key: 'inventory', label: 'Inventory', included: true },
      { key: 'mess', label: 'Mess / Canteen', included: true },
      { key: 'integrations', label: 'Payment / SMS Integrations', included: true },
      { key: 'reports', label: 'Advanced Reports', included: true },
    ],
  },
];

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private packagesSubject = new BehaviorSubject<SubscriptionPackage[]>([...INITIAL_PACKAGES]);
  packages$ = this.packagesSubject.asObservable();

  private activeSubscriptionSubject = new BehaviorSubject<ActiveSubscription>({
    packageId: 1,
    packageName: 'Starter',
    billingCycle: 'free',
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

  upgradeSubscription(packageId: number, billingCycle: 'monthly' | 'annual'): Observable<{ success: boolean }> {
    const pkg = this.packagesSubject.value.find(p => p.id === packageId);
    if (!pkg) return of({ success: false });

    const now = new Date();
    const nextBilling = new Date(now);
    if (billingCycle === 'monthly') {
      nextBilling.setMonth(nextBilling.getMonth() + 1);
    } else {
      nextBilling.setFullYear(nextBilling.getFullYear() + 1);
    }

    this.activeSubscriptionSubject.next({
      packageId: pkg.id,
      packageName: pkg.name,
      billingCycle: pkg.planType === 'free' ? 'free' : billingCycle,
      startDate: now.toISOString(),
      nextBillingDate: pkg.planType === 'paid' ? nextBilling.toISOString() : undefined,
      status: 'active',
    });

    return of({ success: true }).pipe(delay(1000));
  }
}
