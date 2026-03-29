import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SubscriptionPackagesModalComponent } from './subscription-packages-modal.component';
import { Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('SubscriptionPackagesModalComponent', () => {
  let component: SubscriptionPackagesModalComponent;
  let fixture: ComponentFixture<SubscriptionPackagesModalComponent>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate', 'getCurrentNavigation']);
    routerSpy.getCurrentNavigation.and.returnValue(null as any);

    await TestBed.configureTestingModule({
      declarations: [SubscriptionPackagesModalComponent],
      imports: [ReactiveFormsModule],
      providers: [
        { provide: Router, useValue: routerSpy }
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

  it('should disable price fields when planType is "free"', () => {
    component.form.get('planType')!.setValue('free');
    expect(component.form.get('monthlyPrice')!.disabled).toBeTrue();
    expect(component.form.get('annualPrice')!.disabled).toBeTrue();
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

  it('should navigate back on goBack()', () => {
    component.goBack();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/finance/subscription-packages']);
  });

  it('should mark form as touched on submit when invalid', () => {
    component.form.get('name')!.setValue('');
    component.submit();
    expect(component.form.touched).toBeTrue();
  });

  it('should navigate on successful submit', () => {
    component.form.get('name')!.setValue('ValidName');
    component.submit();
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/core/finance/subscription-packages'],
      jasmine.objectContaining({ state: jasmine.objectContaining({ mode: 'create' }) })
    );
  });
});
