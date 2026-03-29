import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BranchOnboardingComponent } from './branch-onboarding.component';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('BranchOnboardingComponent', () => {
  let component: BranchOnboardingComponent;
  let fixture: ComponentFixture<BranchOnboardingComponent>;
  let routerSpy: jasmine.SpyObj<Router>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let branchServiceSpy: jasmine.SpyObj<BranchService>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    branchServiceSpy = jasmine.createSpyObj('BranchService', ['submitBranchOnboarding']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getClientId', 'isParentAccount']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    preferenceServiceSpy.getClientId.and.returnValue('client-001');
    preferenceServiceSpy.isParentAccount.and.returnValue(true);
    branchServiceSpy.submitBranchOnboarding.and.returnValue(of({ success: true, message: 'Created', data: null }));

    const validationPatternsMock = {
      NAME: { BUSINESS_NAME: /.*/, SIMPLE_NAME: /.*/, FULL_NAME: /.*/ },
      EMAIL: { STANDARD: /.*/ },
      PHONE: { INDIAN_MOBILE: /.*/ },
      ADDRESS: { PINCODE: /.*/ },
      URL: { GOOGLE_MAPS: /.*/ }
    };

    await TestBed.configureTestingModule({
      imports: [BranchOnboardingComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: BranchService, useValue: branchServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: ClientOnboardingService, useValue: jasmine.createSpyObj('ClientOnboardingService', ['sendOtp']) },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: ValidationPatternsService, useValue: validationPatternsMock },
        { provide: ErrorMessagesService, useValue: {} }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BranchOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize at step 1', () => {
    expect(component.activeStep).toBe(1);
  });

  it('should have 3 steps defined', () => {
    expect(component.steps.length).toBe(3);
  });

  it('should require hostelName in branchDetailsForm', () => {
    component.branchDetailsForm.get('hostelName')?.setValue('');
    expect(component.branchDetailsForm.get('hostelName')?.hasError('required')).toBeTrue();
  });

  it('should require hostelType in branchDetailsForm', () => {
    component.branchDetailsForm.get('hostelType')?.setValue('');
    expect(component.branchDetailsForm.get('hostelType')?.hasError('required')).toBeTrue();
  });

  it('should require addressLine1 in locationForm', () => {
    component.locationForm.get('addressLine1')?.setValue('');
    expect(component.locationForm.get('addressLine1')?.hasError('required')).toBeTrue();
  });

  it('should require city in locationForm', () => {
    component.locationForm.get('city')?.setValue('');
    expect(component.locationForm.get('city')?.hasError('required')).toBeTrue();
  });

  it('should advance to step 2 when step 1 form is valid', () => {
    component.branchDetailsForm.get('hostelName')?.setValue('Test Hostel');
    component.branchDetailsForm.get('hostelType')?.setValue('Boys');
    component.nextStep();
    expect(component.activeStep).toBe(2);
  });

  it('should show snackbar and not advance when form invalid', () => {
    component.nextStep();
    expect(snackBarSpy.open).toHaveBeenCalled();
    expect(component.activeStep).toBe(1);
  });

  it('should go back one step on prevStep()', () => {
    component.activeStep = 2;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('should not go below step 1 on prevStep()', () => {
    component.activeStep = 1;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('should update step statuses correctly', () => {
    component.activeStep = 2;
    component.updateStepStatus();
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('active');
    expect(component.steps[2].status).toBe('pending');
  });

  it('should have 33 Indian states', () => {
    expect(component.indianStates.length).toBe(33);
  });

  it('should set isEmailVerified initially false', () => {
    expect(component.isEmailVerified).toBeFalse();
  });
});
