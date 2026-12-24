import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { OutletOnboardingComponent } from './outlet-onboarding.component';
import { SignupService } from '../../shared/services/signup.service';
import { ClientOnboardingService } from './services/client-onboarding.service';
import { HostelService } from '../../shared/services/hostel.service';
import { FileService } from '../../shared/services/file.service';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { Router, ActivatedRoute } from '@angular/router';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { LoginService } from '../../auth/login.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';

describe('OutletOnboardingComponent (create mode)', () => {
  let component: OutletOnboardingComponent;
  let fixture: ComponentFixture<OutletOnboardingComponent>;
  let clientOnboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;
  let hostelServiceSpy: jasmine.SpyObj<HostelService>;

  const mockActivatedRoute = {
    queryParams: of({}),
    snapshot: { queryParams: {} }
  };

  beforeEach(async () => {
    clientOnboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', [
      'sendOtp', 'submitOnboarding', 'updateOnboarding', 'inquiryOnboarding',
      'buildOnboardingRequest', 'getAllOnboardings'
    ]);
    const fileServiceSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']);
    fileServiceSpy.uploadFiles.and.returnValue(of({ success: true, data: [] }));
    hostelServiceSpy = jasmine.createSpyObj('HostelService', ['saveDraft', 'getDraft']);
    hostelServiceSpy.getDraft.and.returnValue(of(null));
    hostelServiceSpy.saveDraft.and.returnValue(of({ success: true }));

    await TestBed.configureTestingModule({
      imports: [OutletOnboardingComponent, NoopAnimationsModule],
      providers: [
        { provide: LoginService, useValue: jasmine.createSpyObj('LoginService', { hasAnyRole: false }) },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: ClientOnboardingService, useValue: clientOnboardingServiceSpy },
        { provide: HostelService, useValue: hostelServiceSpy },
        { provide: FileService, useValue: fileServiceSpy },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: SignupService, useValue: jasmine.createSpyObj('SignupService', ['sendOtp', 'validateOtp', 'apply']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        ValidationPatternsService,
        ErrorMessagesService,
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(OutletOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('keeps the accepted acknowledgement version while ticked and drops it on untick', fakeAsync(() => {
    // The component imports MatDialogModule, so it has its own MatDialog.
    spyOn((component as any).dialog, 'open').and.returnValue({ afterClosed: () => of(4) } as any);
    component.isViewOnly = false;
    component.isTermsAccepted = false;
    component.onTermsClick();
    tick(50);
    expect(component.licenseForm.get('acknowledgementVersion')?.value).toBe(4);
    component.onTermsClick();
    expect(component.licenseForm.get('acknowledgementVersion')?.value).toBeNull();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize activeStep to 1', () => {
    expect(component.activeStep).toBe(1);
  });

  it('should have 3 steps', () => {
    expect(component.steps.length).toBe(3);
  });

  it('should have step titles: Owner Details, Hostel Details, License & Property', () => {
    const titles = component.steps.map(s => s.title);
    expect(titles).toContain('Owner Details');
    expect(titles).toContain('Hostel Details');
    expect(titles).toContain('License & Property');
  });

  it('should initialize isEditMode to false', () => {
    expect(component.isEditMode).toBeFalse();
  });

  it('should initialize saving to false', () => {
    expect(component.saving).toBeFalse();
  });

  it('should initialize isEmailVerified to false', () => {
    expect(component.isEmailVerified).toBeFalse();
  });

  it('should initialize hostelPhotos as empty array', () => {
    expect(component.hostelPhotos).toEqual([]);
  });

  it('should initialize fssaiDocument to null', () => {
    expect(component.fssaiDocument).toBeNull();
  });

  it('should have 33 Indian states in list', () => {
    expect(component.indianStates.length).toBe(33);
    expect(component.indianStates).toContain('Maharashtra');
    expect(component.indianStates).toContain('Delhi');
  });

  it('should create ownerForm with required controls', () => {
    expect(component.ownerForm.get('fullName')).toBeTruthy();
    expect(component.ownerForm.get('email')).toBeTruthy();
    expect(component.ownerForm.get('phone')).toBeTruthy();
  });

  it('should create hostelForm with required controls', () => {
    expect(component.hostelForm.get('hostelName')).toBeTruthy();
    expect(component.hostelForm.get('hostelType')).toBeTruthy();
    expect(component.hostelForm.get('city')).toBeTruthy();
    expect(component.hostelForm.get('state')).toBeTruthy();
  });

  it('should create licenseForm with required controls', () => {
    expect(component.licenseForm.get('propertyType')).toBeTruthy();
    expect(component.licenseForm.get('hasFoodLicense')).toBeTruthy();
    expect(component.licenseForm.get('termsAccepted')).toBeTruthy();
  });

  it('should initialize hasFoodLicense to false', () => {
    expect(component.licenseForm.get('hasFoodLicense')?.value).toBeFalse();
  });

  it('prevStep() should not go below 1', () => {
    component.activeStep = 1;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('prevStep() should decrement activeStep from 2 to 1', () => {
    component.activeStep = 2;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('updateStepStatus() should mark a previous invalid step as pending', () => {
    component.activeStep = 2;
    component.updateStepStatus();
    // step 1 is not valid yet (empty owner form, email not verified)
    expect(component.steps[0].status).toBe('pending');
    expect(component.steps[1].status).toBe('active');
    expect(component.steps[2].status).toBe('pending');
  });

  it('updateStepStatus() should mark a previous valid step as completed', () => {
    spyOn(component, 'isStepValid').and.returnValue(true);
    component.activeStep = 2;
    component.updateStepStatus();
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('active');
    expect(component.steps[2].status).toBe('pending');
  });

  it('isStepValid(1) requires a valid ownerForm and a verified email', () => {
    component.ownerForm.get('fullName')?.setValue('John Owner');
    component.ownerForm.get('email')?.setValue('john@example.com');
    component.ownerForm.get('phone')?.setValue('9876543210');
    expect(component.ownerForm.valid).toBeTrue();
    expect(component.isStepValid(1)).toBeFalse();
    component.isEmailVerified = true;
    expect(component.isStepValid(1)).toBeTrue();
  });

  it('isStepValid(1) returns false when ownerForm is invalid', () => {
    expect(component.isStepValid(1)).toBeFalse();
  });

  it('canSubmit() returns false when all forms are invalid', () => {
    expect(component.canSubmit()).toBeFalse();
  });

  it('fssaiNumber should require validation when hasFoodLicense is true', () => {
    component.licenseForm.get('hasFoodLicense')?.setValue(true);
    const fssaiControl = component.licenseForm.get('fssaiNumber');
    fssaiControl?.setValue('');
    fssaiControl?.markAsTouched();
    expect(fssaiControl?.invalid).toBeTrue();
  });

  it('fssaiNumber should have no validators when hasFoodLicense is false', () => {
    component.licenseForm.get('hasFoodLicense')?.setValue(false);
    const fssaiControl = component.licenseForm.get('fssaiNumber');
    expect(fssaiControl?.errors).toBeNull();
  });

  it('removePhoto() should remove photo at given index', () => {
    component.hostelPhotos = [
      { file: new File([''], 'a.jpg'), preview: 'data:a' },
      { file: new File([''], 'b.jpg'), preview: 'data:b' }
    ];
    component.removePhoto(0);
    expect(component.hostelPhotos.length).toBe(1);
    expect(component.hostelPhotos[0].preview).toBe('data:b');
  });

  it('setStep() should allow navigating to a prior step', () => {
    component.activeStep = 2;
    component.setStep(1);
    expect(component.activeStep).toBe(1);
  });

  it('submitOnboarding() should show snackbar if email not verified', () => {
    const snackSpy = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;
    component.isEmailVerified = false;
    component.saving = false;
    // Fill all forms valid enough for canSubmit
    component.ownerForm.get('fullName')?.setValue('Owner Name');
    component.ownerForm.get('email')?.setValue('owner@example.com');
    component.ownerForm.get('phone')?.setValue('9876543210');
    component.hostelForm.get('hostelName')?.setValue('Test Hostel');
    component.hostelForm.get('hostelType')?.setValue('BOYS');
    component.hostelForm.get('addressLine1')?.setValue('123 Street Lane');
    component.hostelForm.get('city')?.setValue('Mumbai');
    component.hostelForm.get('state')?.setValue('Maharashtra');
    component.hostelForm.get('pincode')?.setValue('400001');
    component.licenseForm.get('propertyType')?.setValue('OWNED');
    component.licenseForm.get('termsAccepted')?.setValue(true);
    component.submitOnboarding();
    expect(snackSpy.open).toHaveBeenCalled();
  });

  it('ngOnDestroy() should not throw', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });

  it('should call hostelService.getDraft on init in create mode', () => {
    expect(hostelServiceSpy.getDraft).toHaveBeenCalled();
  });
});

describe('OutletOnboardingComponent (edit mode)', () => {
  let component: OutletOnboardingComponent;
  let fixture: ComponentFixture<OutletOnboardingComponent>;
  let clientOnboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;

  const mockActivatedRoute = {
    queryParams: of({ id: 'onboard-456' }),
    snapshot: { queryParams: { id: 'onboard-456' } }
  };

  beforeEach(async () => {
    clientOnboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', [
      'sendOtp', 'submitOnboarding', 'updateOnboarding', 'inquiryOnboarding',
      'buildOnboardingRequest', 'getAllOnboardings'
    ]);
    const fileServiceSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']);
    fileServiceSpy.uploadFiles.and.returnValue(of({ success: true, data: [] }));
    clientOnboardingServiceSpy.inquiryOnboarding.and.returnValue(of({
      success: true,
      data: {
        ownerFullName: 'Jane Owner',
        ownerEmail: 'jane@example.com',
        ownerPhone: '9876543210',
        hostelName: 'Jane Hostel',
        hostelType: 'GIRLS',
        addressLine1: '456 Road',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        propertyOwnership: 'RENTED',
        termsAndConditionsAccepted: true
      } as any,
      message: '',
      status: 200
    }));

    const hostelServiceSpy = jasmine.createSpyObj('HostelService', ['getDraft', 'saveDraft']);
    hostelServiceSpy.getDraft.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      imports: [OutletOnboardingComponent, NoopAnimationsModule],
      providers: [
        { provide: LoginService, useValue: jasmine.createSpyObj('LoginService', { hasAnyRole: false }) },
        { provide: BreadcrumbService, useValue: jasmine.createSpyObj('BreadcrumbService', ['setBreadcrumbs']) },
        { provide: ClientOnboardingService, useValue: clientOnboardingServiceSpy },
        { provide: HostelService, useValue: hostelServiceSpy },
        { provide: FileService, useValue: fileServiceSpy },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: SignupService, useValue: jasmine.createSpyObj('SignupService', ['sendOtp', 'validateOtp', 'apply']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        ValidationPatternsService,
        ErrorMessagesService,
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(OutletOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create in edit mode', () => {
    expect(component).toBeTruthy();
  });

  it('should set isEditMode to true when id in queryParams', () => {
    expect(component.isEditMode).toBeTrue();
  });

  it('should set onboardingId from queryParams', () => {
    expect(component.onboardingId).toBe('onboard-456');
  });

  it('should call inquiryOnboarding with the id', () => {
    expect(clientOnboardingServiceSpy.inquiryOnboarding).toHaveBeenCalledWith({ id: 'onboard-456' });
  });

  it('should patch ownerForm from loaded data', () => {
    expect(component.ownerForm.get('fullName')?.value).toBe('Jane Owner');
    expect(component.ownerForm.get('email')?.value).toBe('jane@example.com');
  });

  it('should patch hostelForm from loaded data', () => {
    expect(component.hostelForm.get('hostelName')?.value).toBe('Jane Hostel');
    expect(component.hostelForm.get('city')?.value).toBe('Pune');
  });

  it('should set isEmailVerified to true in edit mode', () => {
    expect(component.isEmailVerified).toBeTrue();
  });
});
