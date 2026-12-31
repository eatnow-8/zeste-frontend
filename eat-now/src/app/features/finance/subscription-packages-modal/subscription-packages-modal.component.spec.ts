import { of } from 'rxjs';
import { MaterialModule } from '../../../material/material.module';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ApiService } from '../../../common-library/services/api.service';
import { SubscriptionService } from '../services/subscription.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal.component';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('SubscriptionPackagesModalComponent', () => {
  let component: SubscriptionPackagesModalComponent;
  let fixture: ComponentFixture<SubscriptionPackagesModalComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let subscriptionSpy: jasmine.SpyObj<SubscriptionService>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    subscriptionSpy = jasmine.createSpyObj('SubscriptionService', ['savePackage', 'planFeatureOptions']);
    subscriptionSpy.planFeatureOptions.and.returnValue(of({ success: false } as any));

    await TestBed.configureTestingModule({
      declarations: [SubscriptionPackagesModalComponent],
      imports: [ReactiveFormsModule, MaterialModule, NoopAnimationsModule],
      providers: [
        { provide: ApiService, useValue: apiSpy },
        { provide: SubscriptionService, useValue: subscriptionSpy },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap({}) } } }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SubscriptionPackagesModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should default to create mode', () => {
    expect(component.mode).toBe('create');
  });

  it('should initialize form with required controls', () => {
    expect(component.form.get('name')).toBeTruthy();
    expect(component.form.get('planType')).toBeTruthy();
    expect(component.form.get('packageType')).toBeTruthy();
    expect(component.form.get('currency')).toBeTruthy();
  });

  it('should set planType default to "paid"', () => {
    expect(component.form.get('planType')!.value).toBe('paid');
  });

  it('should set packageType default to "standard"', () => {
    expect(component.form.get('packageType')!.value).toBe('standard');
  });

  it('should set currency default to "INR"', () => {
    expect(component.form.get('currency')!.value).toBe('INR');
  });

  it('should mark form invalid when name is empty', () => {
    component.form.get('name')!.setValue('');
    expect(component.form.get('name')!.invalid).toBeTrue();
  });

  it('should mark name invalid when less than 3 characters', () => {
    component.form.get('name')!.setValue('ab');
    expect(component.form.get('name')!.invalid).toBeTrue();
  });

  it('should mark name valid when at least 3 characters', () => {
    component.form.get('name')!.setValue('Basic');
    expect(component.form.get('name')!.valid).toBeTrue();
  });

  it('should have default modules in modulesArray', () => {
    expect(component.modulesArray.length).toBeGreaterThan(0);
  });

  it('should tick the Advanced Reports module from the branches prompt', () => {
    component.form.get('maxBranches')!.setValue(3);
    component.reportsControl!.setValue(true);
    const module = component.modulesArray.value.find((m: { key: string }) => m.key === 'ADVANCED_REPORTS');
    expect(module.included).toBeTrue();
  });

  it('should disable price fields when planType is "free"', () => {
    component.form.get('planType')!.setValue('free');
    ['monthlyPrice', 'perBedPriceMonthly', 'perBedPriceSixMonths', 'perBedPriceAnnual', 'minMonthlyBilling']
      .forEach(name => expect(component.form.get(name)!.disabled).withContext(name).toBeTrue());
  });

  it('should enable price fields when planType is "paid"', () => {
    component.form.get('planType')!.setValue('free');
    component.form.get('planType')!.setValue('paid');
    expect(component.form.get('monthlyPrice')!.enabled).toBeTrue();
  });

  it('should toggle all modules on toggleAllModules(true)', () => {
    component.toggleAllModules(true);
    const allIncluded = component.modulesArray.controls.every(c => c.get('included')!.value === true);
    expect(allIncluded).toBeTrue();
  });

  it('should toggle all modules off on toggleAllModules(false)', () => {
    component.toggleAllModules(false);
    const allExcluded = component.modulesArray.controls.every(c => c.get('included')!.value === false);
    expect(allExcluded).toBeTrue();
  });

  it('should require a price above 0 for a paid plan but not for a free one', () => {
    const prices = (monthly: number | null, rest: number | null) => component.form.patchValue(
      { perBedPriceMonthly: monthly, perBedPriceSixMonths: rest, perBedPriceAnnual: rest });
    for (const [monthly, rest] of [[null, null], [0, 22], [-1, 22]]) {
      prices(monthly, rest);
      expect(component.form.hasError('paidPrice')).withContext(`${monthly}/${rest}`).toBeTrue();
    }
    prices(25, null);
    expect(component.form.hasError('paidPrice')).toBeFalse();
    prices(null, null);
    component.form.get('planType')!.setValue('free');
    expect(component.form.hasError('paidPrice')).toBeFalse();
    component.form.patchValue({ packageCategory: 'SMS_ADDON', addOnPrice: 0 });
    expect(component.form.hasError('paidPrice')).toBeTrue();
  });

  it('should navigate back on goBack()', () => {
    component.goBack();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/subscription-packages']);
  });

  it('should mark form as touched on submit when invalid', () => {
    component.form.get('name')!.setValue('');
    component.submit();
    expect(component.form.touched).toBeTrue();
  });

  it('should save the package, toast success and navigate back on successful submit', () => {
    subscriptionSpy.savePackage.and.returnValue(of({ success: true, message: '' } as any));
    component.form.get('name')!.setValue('ValidName');
    component.submit();
    expect(subscriptionSpy.savePackage).toHaveBeenCalledWith(jasmine.objectContaining({ name: 'ValidName', apiId: undefined }));
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Package "ValidName" created successfully.', 'SUCCESS');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/subscription-packages']);
  });

  it('should stay on the page and show the error when saving fails', () => {
    subscriptionSpy.savePackage.and.returnValue(of({ success: false, message: 'Name already used' } as any));
    component.form.get('name')!.setValue('ValidName');
    component.submit();
    expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Name already used', 'ERROR');
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });

  it('shows the core modules read-only and lists what Inventory contains', () => {
    const page: HTMLElement = fixture.nativeElement;
    const core = page.querySelectorAll('.core-modules mat-checkbox input');
    expect(core.length).toBeGreaterThan(0);
    core.forEach(box => expect((box as HTMLInputElement).disabled).toBeTrue());
    expect(page.textContent).toContain('Purchase orders');
    expect(page.textContent).not.toContain('Webhooks');
  });
});
