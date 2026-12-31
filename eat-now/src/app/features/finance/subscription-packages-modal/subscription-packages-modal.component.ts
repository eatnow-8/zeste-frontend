import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { AbstractControl, FormControl, FormArray, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  PackageModule,
  SubscriptionPackage,
  PlanType,
} from '../subscription-packages/subscription-packages.component';
import { CORE_MODULES, HOSTEL_FEATURES, PLAN_MODULES, SubscriptionService } from '../services/subscription.service';
import { ApiService } from '../../../common-library/services/api.service';

/** A paid plan or message pack needs a price above 0; per-bed plans need the monthly one, longer terms may stay empty. */
export function paidPriceValidator(group: AbstractControl): ValidationErrors | null {
  const v = (group as FormGroup).getRawValue();
  const addon = v.packageCategory === 'WHATSAPP_ADDON' || v.packageCategory === 'SMS_ADDON';
  if (!addon && v.planType !== 'paid') return null;
  const prices: unknown[] = addon ? [v.addOnPrice]
    : v.pricingMode === 'flat' ? [v.monthlyPrice]
    : [v.perBedPriceMonthly, v.perBedPriceSixMonths, v.perBedPriceAnnual];
  const optional = prices.slice(1).filter(p => p !== null && p !== undefined && p !== '');
  return [prices[0], ...optional].every(p => Number(p) > 0) ? null : { paidPrice: true };
}

@Component({
  selector: 'app-subscription-packages-modal',
  templateUrl: './subscription-packages-modal.component.html',
  styleUrls: ['./subscription-packages-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SubscriptionPackagesModalComponent implements OnInit {
  form!: FormGroup;
  readonly coreModules = CORE_MODULES;
  mode: 'create' | 'edit' = 'create';
  private pkgToEdit?: SubscriptionPackage;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private subscriptionService: SubscriptionService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {}

  /** The address alone decides: ?id= edits that plan (also after a refresh), no id is an empty Add form. */
  ngOnInit(): void {
    const id = this.route.snapshot.queryParamMap.get('id');
    if (!id) {
      this.buildForm();
      return;
    }
    this.mode = 'edit';
    this.subscriptionService.fetchPackagesFromApi().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: packages => {
        this.pkgToEdit = packages.find(p => p.apiId === id || String(p.id) === id);
        if (this.pkgToEdit) {
          this.buildForm();
          this.cdr.markForCheck();
        } else {
          this.leaveWithError('This package no longer exists.');
        }
      },
      error: () => this.leaveWithError('Could not load the package.')
    });
  }

  private leaveWithError(message: string): void {
    this.apiService.openSnackBar(message, 'ERROR');
    this.goBack();
  }

  private buildForm(): void {
    const pkg = this.pkgToEdit;

    // Limits: an empty field is sent as null, which the backend treats as "unlimited".
    this.form = this.fb.group({
      id: [pkg?.id ?? 0],
      packageCategory: [pkg?.packageCategory ?? 'SUBSCRIPTION_PLAN', Validators.required],
      addOnMessageCount: [pkg?.addOnMessageCount ?? 1000, [Validators.min(1)]],
      addOnPrice: [pkg?.addOnPrice ?? 199, [Validators.min(0)]],
      addOnValidityMonths: [pkg ? (pkg.addOnValidityMonths ?? null) : 12, [Validators.min(1)]],
      name: [pkg?.name ?? '', [Validators.required, Validators.minLength(3), Validators.maxLength(50)]],
      description: [pkg?.description ?? '', [Validators.maxLength(500)]],
      planType: [pkg?.planType ?? ('paid' as PlanType), Validators.required],
      packageType: [pkg?.packageType ?? 'standard', Validators.required],
      currency: [pkg?.currency ?? 'INR', Validators.required],
      pricingMode: [pkg?.pricingMode ?? 'per_bed'],
      monthlyPrice: [pkg?.monthlyPrice ?? null, [Validators.min(0)]],
      maxBeds: [pkg ? (pkg.maxBeds ?? null) : 100, [Validators.min(1)]],
      maxBranches: [pkg?.maxBranches ?? null, [Validators.min(1)]],
      storageLimitMb: [pkg?.storageLimitMb ?? null, [Validators.min(0)]],
      emailsPerMonth: [pkg?.emailsPerMonth ?? null, [Validators.min(0)]],
      smsPerBedPerMonth: [pkg?.smsPerBedPerMonth ?? null, [Validators.min(0)]],
      perBedPriceMonthly: [pkg ? (pkg.perBedPriceMonthly ?? null) : 25, [Validators.min(0)]],
      perBedPriceSixMonths: [pkg ? (pkg.perBedPriceSixMonths ?? null) : 22, [Validators.min(0)]],
      perBedPriceAnnual: [pkg ? (pkg.perBedPriceAnnual ?? null) : 20, [Validators.min(0)]],
      minMonthlyBilling: [pkg ? (pkg.minMonthlyBilling ?? null) : 500, [Validators.min(0)]],
      whatsappQuotaPerBed: [pkg ? (pkg.whatsappQuotaPerBed ?? null) : 20, [Validators.min(0)]],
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
      features: this.fb.array([]),
    }, { validators: paidPriceValidator });
    this.loadFeatureChecklist();

    this.updatePriceFieldState(this.form.get('planType')!.value);
    this.form.get('planType')!.valueChanges.subscribe((val) =>
      this.updatePriceFieldState(val)
    );
  }

  get modulesArray(): FormArray {
    return this.form.get('modules') as FormArray;
  }

  /** The Advanced Reports module tick, also offered next to Max Branches. */
  get reportsControl(): FormControl<boolean> | null {
    const module = this.modulesArray.controls.find(c => c.get('key')!.value === 'ADVANCED_REPORTS');
    return (module?.get('included') as FormControl<boolean> | undefined) ?? null;
  }

  /** An older plan has no feature list: its hostels keep only what they already switched on. */
  get legacyPlan(): boolean { return !!this.pkgToEdit && this.pkgToEdit.featureKeys == null; }

  get featuresArray(): FormArray {
    return this.form.get('features') as FormArray;
  }

  /** Hostel feature checklist from the server. An older plan (no list saved) shows none ticked. */
  private loadFeatureChecklist(): void {
    this.subscriptionService.planFeatureOptions().subscribe(res => {
      const fromServer = res?.success ? res.data?.features ?? [] : [];
      // The server list needs the latest subscriptioncore; until then show the built-in one so the card is never empty.
      const options = fromServer.length ? fromServer : [...HOSTEL_FEATURES];
      const saved = this.pkgToEdit?.featureKeys;
      options.forEach(o => this.featuresArray.push(this.fb.group({
        key: [o.key],
        label: [o.label],
        included: [!!saved?.includes(o.key)],
      })));
      this.cdr.markForCheck();
    });
  }

  toggleAllFeatures(value: boolean): void {
    this.featuresArray.controls.forEach(c => c.get('included')!.setValue(value));
  }

  get isAddon(): boolean {
    const c = this.form?.get('packageCategory')?.value;
    return c === 'WHATSAPP_ADDON' || c === 'SMS_ADDON';
  }

  private updatePriceFieldState(planType: PlanType): void {
    const priceControls = ['monthlyPrice', 'perBedPriceMonthly', 'perBedPriceSixMonths', 'perBedPriceAnnual', 'minMonthlyBilling'];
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

  screensOf(key: string): string {
    return PLAN_MODULES.find(m => m.key === key)?.screens.join(', ') ?? '';
  }

  /** Backend modules (INVENTORY, ADVANCED_REPORTS) plus any unknown keys already on the package. */
  private getMergedModules(existingModules?: PackageModule[]): PackageModule[] {
    const defaults: PackageModule[] = PLAN_MODULES.map(m => ({ key: m.key, label: m.label, included: false }));
    if (!existingModules || existingModules.length === 0) {
      return defaults;
    }
    const included = new Map<string, boolean>();
    existingModules.forEach(m => included.set(m.key, m.included));
    const merged = defaults.map(d => ({ ...d, included: included.get(d.key) ?? false }));
    existingModules
      .filter(m => !defaults.some(d => d.key === m.key))
      .forEach(m => merged.push({ ...m }));
    return merged;
  }

  toggleAllModules(value: boolean): void {
    this.modulesArray.controls.forEach((ctrl) =>
      ctrl.get('included')!.setValue(value)
    );
  }

  goBack(): void {
    this.router.navigate(['/core/finance/subscription-packages']);
  }

  saving = false;

  submit(): void {
    if (this.saving) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const rawData = this.form.getRawValue();
    const data: SubscriptionPackage = {
      ...rawData,
      // Only an existing backend package has an apiId; it decides save vs update.
      apiId: this.pkgToEdit?.apiId
    };
    const label = rawData.packageCategory === 'SMS_ADDON' ? 'SMS add-on pack'
      : rawData.packageCategory === 'WHATSAPP_ADDON' ? 'WhatsApp add-on pack' : 'Package';

    this.saving = true;
    this.subscriptionService.savePackage(data).subscribe({ next: res => {
      this.saving = false;
      if (res && res.success) {
        const msg = this.mode === 'create'
          ? `${label} "${data.name}" created successfully.`
          : `${label} "${data.name}" updated successfully.`;
        this.apiService.openSnackBar(msg, 'SUCCESS');
        this.router.navigate(['/core/finance/subscription-packages']);
      } else {
        this.apiService.openSnackBar(res?.message || `Failed to save ${label.toLowerCase()}.`, 'ERROR');
      }
    }, error: () => { this.saving = false; } });
  }
}
