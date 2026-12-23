import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BranchOnboardingComponent } from './branch-onboarding.component';
import { Router, ActivatedRoute } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { HostelService } from '../../shared/services/hostel.service';
import { FileService } from '../../shared/services/file.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('BranchOnboardingComponent', () => {
  let component: BranchOnboardingComponent;
  let fixture: ComponentFixture<BranchOnboardingComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let clientOnboardingServiceSpy: jasmine.SpyObj<ClientOnboardingService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let hostelServiceSpy: jasmine.SpyObj<HostelService>;

  const mockDialogRef = {
    afterClosed: () => of({ verified: true, message: 'Email verified successfully!' })
  } as MatDialogRef<any>;

  const validationPatternsMock: Partial<ValidationPatternsService> = {
    NAME: { FULL_NAME: /.*/, SIMPLE_NAME: /.*/, BUSINESS_NAME: /.*/ } as any,
    EMAIL: { STANDARD: /.*/ } as any,
    PHONE: { INDIAN_MOBILE: /.*/ } as any,
    ADDRESS: { PINCODE: /.*/ } as any,
    IDENTITY: { AADHAR_PLAIN: /.*/, PAN: /.*/ } as any,
    LICENSE: { FSSAI: /.*/ } as any
  };

  const errorMessagesMock: Partial<ErrorMessagesService> = {
    REQUIRED: { DEFAULT: 'This field is required' } as any
  };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getClientId']);
    clientOnboardingServiceSpy = jasmine.createSpyObj('ClientOnboardingService', [
      'sendOtp', 'buildOnboardingRequest', 'submitOnboarding'
    ]);
    const fileServiceSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'downloadFile']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    hostelServiceSpy = jasmine.createSpyObj('HostelService', ['getHostelTypes']);

    preferenceServiceSpy.getClientId.and.returnValue('client-001');
    clientOnboardingServiceSpy.sendOtp.and.returnValue(of({ success: true, message: 'OTP sent' }));
    fileServiceSpy.uploadFiles.and.returnValue(of({ success: true, data: ['doc.pdf'] }));
    clientOnboardingServiceSpy.buildOnboardingRequest.and.returnValue({} as any);
    clientOnboardingServiceSpy.submitOnboarding.and.returnValue(of({ success: true, message: 'Branch added successfully!', status: 200, data: null }));
    dialogSpy.open.and.returnValue(mockDialogRef as any);

    await TestBed.configureTestingModule({
      imports: [BranchOnboardingComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: ClientOnboardingService, useValue: clientOnboardingServiceSpy },
        { provide: HostelService, useValue: hostelServiceSpy },
        { provide: FileService, useValue: fileServiceSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: ValidationPatternsService, useValue: validationPatternsMock },
        { provide: ErrorMessagesService, useValue: errorMessagesMock }
      ]
    })
      // The standalone component imports MatDialogModule, which provides its own MatDialog.
      .overrideProvider(MatDialog, { useValue: dialogSpy })
      .compileComponents();

    fixture = TestBed.createComponent(BranchOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  // ─── Component Creation ───────────────────────────────────────────────────────

  it('should create the component', () => {
    expect(component).toBeTruthy();
  });

  // ─── ngOnInit ─────────────────────────────────────────────────────────────────

  it('should call getClientId on init', () => {
    expect(preferenceServiceSpy.getClientId).toHaveBeenCalled();
  });

  it('should initialize all three forms on init', () => {
    expect(component.ownerForm).toBeTruthy();
    expect(component.hostelForm).toBeTruthy();
    expect(component.licenseForm).toBeTruthy();
  });

  it('should redirect to login when clientId is null on init', () => {
    preferenceServiceSpy.getClientId.and.returnValue(null);
    const fixture2 = TestBed.createComponent(BranchOnboardingComponent);
    // Call ngOnInit directly: the forms are never built on this path, so the template is not rendered here.
    fixture2.componentInstance.ngOnInit();
    expect(snackBarSpy.open).toHaveBeenCalledWith('Session expired. Please login again.', 'Close', { duration: 3000 });
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/auth/login']);
    fixture2.componentInstance.ngOnDestroy();
  });

  it('should initialize at step 1', () => {
    expect(component.activeStep).toBe(1);
  });

  it('should define 3 steps', () => {
    expect(component.steps.length).toBe(3);
    expect(component.steps[0].title).toBe('Owner Details');
    expect(component.steps[1].title).toBe('Branch Details');
    expect(component.steps[2].title).toBe('License & Property');
  });

  it('should initialize isEmailVerified as false', () => {
    expect(component.isEmailVerified).toBeFalse();
  });

  it('should initialize isTermsAccepted as false', () => {
    expect(component.isTermsAccepted).toBeFalse();
  });

  it('should have 33 Indian states defined', () => {
    expect(component.indianStates.length).toBe(33);
  });

  // ─── ownerForm Validators ─────────────────────────────────────────────────────

  it('should require fullName in ownerForm', () => {
    component.ownerForm.get('fullName')?.setValue('');
    expect(component.ownerForm.get('fullName')?.hasError('required')).toBeTrue();
  });

  it('should require email in ownerForm', () => {
    component.ownerForm.get('email')?.setValue('');
    expect(component.ownerForm.get('email')?.hasError('required')).toBeTrue();
  });

  it('should require phone in ownerForm', () => {
    component.ownerForm.get('phone')?.setValue('');
    expect(component.ownerForm.get('phone')?.hasError('required')).toBeTrue();
  });

  it('should make ownerForm valid with all required fields filled', () => {
    component.ownerForm.patchValue({
      fullName: 'John Doe',
      email: 'john@example.com',
      phone: '9876543210'
    });
    expect(component.ownerForm.valid).toBeTrue();
  });

  // ─── hostelForm Validators ────────────────────────────────────────────────────

  it('should require hostelName in hostelForm', () => {
    component.hostelForm.get('hostelName')?.setValue('');
    expect(component.hostelForm.get('hostelName')?.hasError('required')).toBeTrue();
  });

  it('should require hostelType in hostelForm', () => {
    component.hostelForm.get('hostelType')?.setValue('');
    expect(component.hostelForm.get('hostelType')?.hasError('required')).toBeTrue();
  });

  it('should require addressLine1 in hostelForm', () => {
    component.hostelForm.get('addressLine1')?.setValue('');
    expect(component.hostelForm.get('addressLine1')?.hasError('required')).toBeTrue();
  });

  it('should require city in hostelForm', () => {
    component.hostelForm.get('city')?.setValue('');
    expect(component.hostelForm.get('city')?.hasError('required')).toBeTrue();
  });

  it('should require state in hostelForm', () => {
    component.hostelForm.get('state')?.setValue('');
    expect(component.hostelForm.get('state')?.hasError('required')).toBeTrue();
  });

  it('should require pincode in hostelForm', () => {
    component.hostelForm.get('pincode')?.setValue('');
    expect(component.hostelForm.get('pincode')?.hasError('required')).toBeTrue();
  });

  // ─── licenseForm Validators ───────────────────────────────────────────────────

  it('should require propertyType in licenseForm', () => {
    component.licenseForm.get('propertyType')?.setValue('');
    expect(component.licenseForm.get('propertyType')?.hasError('required')).toBeTrue();
  });

  it('should require termsAccepted to be true in licenseForm', () => {
    component.licenseForm.get('termsAccepted')?.setValue(false);
    expect(component.licenseForm.get('termsAccepted')?.hasError('required')).toBeTrue();
  });

  it('should add fssaiNumber validators when hasFoodLicense is true', () => {
    component.licenseForm.get('hasFoodLicense')?.setValue(true);
    component.licenseForm.get('fssaiNumber')?.setValue('');
    expect(component.licenseForm.get('fssaiNumber')?.hasError('required')).toBeTrue();
  });

  it('should clear fssaiNumber validators when hasFoodLicense is false', () => {
    component.licenseForm.get('hasFoodLicense')?.setValue(true);
    component.licenseForm.get('hasFoodLicense')?.setValue(false);
    component.licenseForm.get('fssaiNumber')?.setValue('');
    expect(component.licenseForm.get('fssaiNumber')?.valid).toBeTrue();
  });

  // ─── isStepValid ──────────────────────────────────────────────────────────────

  it('should return false for step 1 when ownerForm is invalid', () => {
    expect(component.isStepValid(1)).toBeFalse();
  });

  it('should return false for step 1 even with valid ownerForm when email not verified', () => {
    component.ownerForm.patchValue({
      fullName: 'John Doe',
      email: 'john@example.com',
      phone: '9876543210'
    });
    expect(component.isStepValid(1)).toBeFalse();
  });

  it('should return true for step 1 when ownerForm is valid and email is verified', () => {
    component.ownerForm.patchValue({
      fullName: 'John Doe',
      email: 'john@example.com',
      phone: '9876543210'
    });
    component.isEmailVerified = true;
    expect(component.isStepValid(1)).toBeTrue();
  });

  it('should return false for step 2 when hostelForm is invalid', () => {
    expect(component.isStepValid(2)).toBeFalse();
  });

  it('should return true for step 2 when hostelForm is valid', () => {
    component.hostelForm.patchValue({
      hostelName: 'Test Hostel',
      hostelType: 'Boys',
      addressLine1: '123 Main Street',
      city: 'Hyderabad',
      state: 'Telangana',
      pincode: '500001'
    });
    expect(component.isStepValid(2)).toBeTrue();
  });

  it('should return true for unknown step id', () => {
    expect(component.isStepValid(99)).toBeTrue();
  });

  // ─── nextStep ────────────────────────────────────────────────────────────────

  it('should show snackbar and not advance when step 1 form is invalid on nextStep()', () => {
    component.activeStep = 1;
    component.nextStep();
    expect(snackBarSpy.open).toHaveBeenCalled();
    expect(component.activeStep).toBe(1);
  });

  it('should show email verification message when on step 1 and email not verified', () => {
    component.activeStep = 1;
    component.ownerForm.patchValue({
      fullName: 'John Doe',
      email: 'john@example.com',
      phone: '9876543210'
    });
    component.isEmailVerified = false;
    component.nextStep();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Please verify your email address first.',
      'Close',
      { duration: 3000 }
    );
  });

  it('should advance to step 2 when step 1 is valid and email is verified', () => {
    component.activeStep = 1;
    component.ownerForm.patchValue({
      fullName: 'John Doe',
      email: 'john@example.com',
      phone: '9876543210'
    });
    component.isEmailVerified = true;
    component.nextStep();
    expect(component.activeStep).toBe(2);
  });

  // ─── prevStep ────────────────────────────────────────────────────────────────

  it('should go back to step 1 from step 2 on prevStep()', () => {
    component.activeStep = 2;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('should not go below step 1 on prevStep()', () => {
    component.activeStep = 1;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  // ─── setStep ─────────────────────────────────────────────────────────────────

  it('should navigate backwards freely with setStep()', () => {
    component.activeStep = 3;
    component.setStep(2);
    expect(component.activeStep).toBe(2);
  });

  it('should show snackbar and stay on current step when trying to skip to future invalid step', () => {
    component.activeStep = 1;
    component.setStep(2);
    expect(snackBarSpy.open).toHaveBeenCalled();
    expect(component.activeStep).toBe(1);
  });

  // ─── updateStepStatus ─────────────────────────────────────────────────────────

  it('should set step 1 status to active when activeStep is 1', () => {
    component.activeStep = 1;
    component.updateStepStatus();
    expect(component.steps[0].status).toBe('active');
    expect(component.steps[1].status).toBe('pending');
    expect(component.steps[2].status).toBe('pending');
  });

  it('should set step 2 as active and mark step 1 appropriately when activeStep is 2', () => {
    component.activeStep = 2;
    component.updateStepStatus();
    expect(component.steps[1].status).toBe('active');
    expect(component.steps[2].status).toBe('pending');
  });

  // ─── filterStates ─────────────────────────────────────────────────────────────

  it('should filter Indian states by query', () => {
    const mockEvent = { target: { value: 'tel' } } as unknown as Event;
    component.filterStates(mockEvent);
    expect(component.filteredIndianStates.length).toBeGreaterThan(0);
    component.filteredIndianStates.forEach(s => {
      expect(s.toLowerCase()).toContain('tel');
    });
  });

  it('should return all states when filter query is empty', () => {
    const mockEvent = { target: { value: '' } } as unknown as Event;
    component.filterStates(mockEvent);
    expect(component.filteredIndianStates.length).toBe(component.indianStates.length);
  });

  // ─── clearStateSearch ─────────────────────────────────────────────────────────

  it('should reset stateSearchQuery and restore all states on clearStateSearch()', () => {
    component.stateSearchQuery = 'tel';
    component.filteredIndianStates = ['Telangana'];
    component.clearStateSearch();
    expect(component.stateSearchQuery).toBe('');
    expect(component.filteredIndianStates.length).toBe(component.indianStates.length);
  });

  // ─── clearStateSelection ──────────────────────────────────────────────────────

  it('should clear hostelForm state value on clearStateSelection()', () => {
    component.hostelForm.get('state')?.setValue('Telangana');
    const mockEvent = { stopPropagation: jasmine.createSpy('stopPropagation') } as unknown as Event;
    component.clearStateSelection(mockEvent);
    expect(component.hostelForm.get('state')?.value).toBe('');
  });

  // ─── verifyEmail ──────────────────────────────────────────────────────────────

  it('should show snackbar when email control is invalid on verifyEmail()', () => {
    component.ownerForm.get('email')?.setValue('invalid-email-no-domain');
    component.verifyEmail();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Please enter a valid email address first',
      'Close',
      { duration: 3000 }
    );
  });

  it('should call sendOtp when email is valid on verifyEmail()', () => {
    component.ownerForm.get('email')?.setValue('test@example.com');
    component.verifyEmail();
    expect(clientOnboardingServiceSpy.sendOtp).toHaveBeenCalledWith('test@example.com', 'EMAIL_VERIFY');
  });

  it('should open OTP dialog when sendOtp succeeds', () => {
    component.ownerForm.get('email')?.setValue('test@example.com');
    component.verifyEmail();
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  // ─── onTermsClick ─────────────────────────────────────────────────────────────

  it('should uncheck terms when already accepted on onTermsClick()', () => {
    component.isTermsAccepted = true;
    component.onTermsClick();
    expect(component.isTermsAccepted).toBeFalse();
    expect(component.licenseForm.get('termsAccepted')?.value).toBeFalse();
  });

  it('should open acknowledgement dialog when terms not yet accepted on onTermsClick()', () => {
    component.isTermsAccepted = false;
    const ackDialogRef = { afterClosed: () => of(3) } as MatDialogRef<any>;
    dialogSpy.open.and.returnValue(ackDialogRef);
    component.onTermsClick();
    expect(dialogSpy.open).toHaveBeenCalled();
    expect(component.licenseForm.get('acknowledgementVersion')?.value).toBe(3);
  });

  // ─── onPhotosSelect ───────────────────────────────────────────────────────────

  it('should not exceed 5 hostel photos', () => {
    component.hostelPhotos = Array(5).fill({ file: new File([], 'test.jpg'), preview: 'data:image/png;base64,' });
    const mockEvent = {
      target: {
        files: [new File([''], 'extra.jpg', { type: 'image/jpeg' })],
        value: ''
      }
    } as unknown as Event;
    component.onPhotosSelect(mockEvent);
    expect(component.hostelPhotos.length).toBe(5);
  });

  // ─── removePhoto ──────────────────────────────────────────────────────────────

  it('should remove photo at given index on removePhoto()', () => {
    component.hostelPhotos = [
      { file: new File([], 'photo1.jpg'), preview: 'preview1' },
      { file: new File([], 'photo2.jpg'), preview: 'preview2' }
    ];
    component.removePhoto(0);
    expect(component.hostelPhotos.length).toBe(1);
    expect(component.hostelPhotos[0].preview).toBe('preview2');
  });

  // ─── onFssaiDocSelect ────────────────────────────────────────────────────────

  it('should assign fssai document on file selection', () => {
    const mockFile = new File(['content'], 'fssai.pdf', { type: 'application/pdf' });
    const mockEvent = {
      target: { files: [mockFile] }
    } as unknown as Event;
    component.onFssaiDocSelect(mockEvent);
    expect(component.fssaiDocument).toBe(mockFile);
  });

  // ─── submitOnboarding ────────────────────────────────────────────────────────

  it('should show snackbar and go to step 1 when email not verified on submitOnboarding()', () => {
    component.isEmailVerified = false;
    component.submitOnboarding();
    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Please verify your email address before submitting.',
      'Close',
      { duration: 4000 }
    );
    expect(component.activeStep).toBe(1);
  });

  it('should not submit if already saving', () => {
    component.saving = true;
    component.isEmailVerified = true;
    component.submitOnboarding();
    expect(clientOnboardingServiceSpy.submitOnboarding).not.toHaveBeenCalled();
  });

  it('should navigate to branches-management on successful submission', fakeAsync(() => {
    component.isEmailVerified = true;
    component.saving = false;
    clientOnboardingServiceSpy.submitOnboarding.and.returnValue(
      of({ success: true, message: 'Branch added successfully!', status: 200, data: null })
    );
    component.submitOnboarding();
    tick();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/core/branches-management']);
  }));

  // ─── ngOnDestroy ──────────────────────────────────────────────────────────────

  it('should complete destroy$ on ngOnDestroy()', () => {
    const nextSpy = spyOn((component as any).destroy$, 'next');
    const completeSpy = spyOn((component as any).destroy$, 'complete');
    component.ngOnDestroy();
    expect(nextSpy).toHaveBeenCalled();
    expect(completeSpy).toHaveBeenCalled();
  });
});
