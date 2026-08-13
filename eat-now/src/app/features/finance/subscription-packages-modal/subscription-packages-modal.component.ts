import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  PackageModule,
  SubscriptionPackage,
  PlanType,
} from '../subscription-packages/subscription-packages.component';
import { SubscriptionService } from '../services/subscription.service';
import { ApiService } from '../../../common-library/services/api.service';

export interface SubscriptionPackagesModalData {
  mode: 'create' | 'edit';
  value?: SubscriptionPackage;
}

@Component({
  selector: 'app-subscription-packages-modal',
  templateUrl: './subscription-packages-modal.component.html',
  styleUrls: ['./subscription-packages-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionPackagesModalComponent implements OnInit {
  form!: FormGroup;
  mode: 'create' | 'edit' = 'create';
  private pkgToEdit?: SubscriptionPackage;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private subscriptionService: SubscriptionService,
    private apiService: ApiService
  ) {
    // Read data from router navigation state (set in list component)
    const nav = this.router.getCurrentNavigation();
    const state = (nav?.extras?.state || {}) as SubscriptionPackagesModalData;

    if (state.mode) this.mode = state.mode;
    if (state.value) this.pkgToEdit = state.value;
  }

  ngOnInit(): void {
    const pkg = this.pkgToEdit;

    this.form = this.fb.group({
      id: [pkg?.id ?? 0],
      packageCategory: [pkg?.packageCategory ?? 'SUBSCRIPTION_PLAN', Validators.required],
      addOnMessageCount: [pkg?.addOnMessageCount ?? 1000, [Validators.min(1)]],
      addOnPrice: [pkg?.addOnPrice ?? 199, [Validators.min(0)]],
      name: [pkg?.name ?? '', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      description: [pkg?.description ?? '', [Validators.maxLength(500)]],
      planType: [pkg?.planType ?? ('paid' as PlanType), Validators.required],
      packageType: [pkg?.packageType ?? 'standard', Validators.required],
      currency: [pkg?.currency ?? 'INR', Validators.required],
      monthlyPrice: [pkg?.monthlyPrice ?? null, [Validators.min(0)]],
      annualPrice: [pkg?.annualPrice ?? null, [Validators.min(0)]],
      lifetimePrice: [pkg?.lifetimePrice ?? null, [Validators.min(0)]],
      maxBeds: [pkg?.maxBeds ?? 100, [Validators.min(1)]],
      perBedPriceMonthly: [pkg?.perBedPriceMonthly ?? 25, [Validators.min(0)]],
      perBedPriceSixMonths: [pkg?.perBedPriceSixMonths ?? 22, [Validators.min(0)]],
      perBedPriceAnnual: [pkg?.perBedPriceAnnual ?? 20, [Validators.min(0)]],
      minMonthlyBilling: [pkg?.minMonthlyBilling ?? 500, [Validators.min(0)]],
      whatsappQuotaPerBed: [pkg?.whatsappQuotaPerBed ?? 20, [Validators.min(0)]],
      trialDays: [pkg?.trialDays ?? null, [Validators.min(1)]],
      recommended: [pkg?.recommended ?? false],
      isPrivate: [pkg?.isPrivate ?? false],
      isActive: [pkg?.isActive ?? true],
      isDefault: [pkg?.isDefault ?? false],
      modules: this.fb.array(
        this.getMergedModules(pkg?.modules).map((m) =>
          this.fb.group({
            key: [m.key],
            label: [m.label],
            included: [m.included],
          })
        )
      ),
    });

    this.updatePriceFieldState(this.form.get('planType')!.value);
    this.form.get('planType')!.valueChanges.subscribe((val) =>
      this.updatePriceFieldState(val)
    );
  }

  get modulesArray(): FormArray {
    return this.form.get('modules') as FormArray;
  }

  private updatePriceFieldState(planType: PlanType): void {
    const priceControls = ['monthlyPrice', 'annualPrice', 'lifetimePrice', 'perBedPriceMonthly', 'perBedPriceSixMonths', 'perBedPriceAnnual'];
    if (planType === 'free') {
      priceControls.forEach((c) =>
        this.form.get(c)?.disable({ emitEvent: false })
      );
    } else {
      priceControls.forEach((c) =>
        this.form.get(c)?.enable({ emitEvent: false })
      );
    }
  }

  private getMergedModules(existingModules?: PackageModule[]): PackageModule[] {
    const defaults = this.getDefaultModules();
    if (!existingModules || existingModules.length === 0) {
      return defaults;
    }
    const map = new Map<string, boolean>();
    existingModules.forEach(m => map.set(m.key, m.included));

    return defaults.map(d => ({
      ...d,
      included: map.has(d.key) ? map.get(d.key)! : false
    }));
  }

  /**
   * Defaults for a brand-new package. The features listed under "Features Included
   * (All Plans)" in the per-bed pricing model doc are pre-checked here so every new
   * package starts consistent with that guarantee (matches the Subscription Info popup).
   */
  private getDefaultModules(): PackageModule[] {
    return [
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
      { key: 'notifications', label: 'Notifications Center', included: false },
      { key: 'whatsapp-notifications', label: 'WhatsApp Notifications', included: true },
      { key: 'uam', label: 'IAM & Access Control', included: false },
      { key: 'reports', label: 'Reports & Analytics', included: true },
      { key: 'payment-integrations', label: 'Payment Integrations', included: true },
      { key: 'sms-integrations', label: 'SMS Integrations', included: false },
    ];
  }

  toggleAllModules(value: boolean): void {
    this.modulesArray.controls.forEach((ctrl) =>
      ctrl.get('included')!.setValue(value)
    );
  }

  goBack(): void {
    this.router.navigate(['/core/finance/subscription-packages']);
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const rawData = this.form.getRawValue();
    const isAddon = rawData.packageCategory === 'WHATSAPP_ADDON';

    if (isAddon) {
      this.subscriptionService.saveAddonPackageApi(
        rawData.name,
        Number(rawData.addOnMessageCount || 1000),
        Number(rawData.addOnPrice || 0),
        rawData.isActive ?? true
      ).subscribe(res => {
        if (res && res.success) {
          this.apiService.openSnackBar(`WhatsApp Add-on Pack "${rawData.name}" saved successfully.`, 'SUCCESS');
          this.router.navigate(['/core/finance/subscription-packages']);
        } else {
          this.apiService.openSnackBar(res?.message || 'Failed to save WhatsApp add-on pack.', 'ERROR');
        }
      });
    } else {
      const data: SubscriptionPackage = {
        ...rawData,
        apiId: this.pkgToEdit?.apiId || (typeof rawData.id === 'string' ? rawData.id : undefined)
      };
      this.subscriptionService.savePackage(data).subscribe({
        next: (res) => {
          if (res && res.success) {
            const msg = this.mode === 'create'
              ? `Package "${data.name}" created successfully.`
              : `Package "${data.name}" updated successfully.`;
            this.apiService.openSnackBar(msg, 'SUCCESS');
            this.router.navigate(['/core/finance/subscription-packages']);
          } else {
            this.apiService.openSnackBar(res?.message || 'Failed to save package.', 'ERROR');
          }
        },
        error: (err) => {
          this.apiService.openSnackBar(err?.error?.message || 'Failed to save package.', 'ERROR');
        }
      });
    }
  }
}