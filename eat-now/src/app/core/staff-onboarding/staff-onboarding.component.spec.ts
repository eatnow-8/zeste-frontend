import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StaffOnboardingComponent } from './staff-onboarding.component';
import { StaffService } from './services/staff.service';
import { FileService } from '../../shared/services/file.service';
import { ApiService } from '../../common-library/services/api.service';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { Location } from '@angular/common';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of } from 'rxjs';

describe('StaffOnboardingComponent', () => {
  let component: StaffOnboardingComponent;
  let fixture: ComponentFixture<StaffOnboardingComponent>;
  let staffServiceSpy: jasmine.SpyObj<StaffService>;
  let routerSpy: jasmine.SpyObj<Router>;

  const mockActivatedRoute = {
    snapshot: {
      queryParamMap: {
        get: jasmine.createSpy('get').and.returnValue(null)
      }
    }
  };

  beforeEach(async () => {
    staffServiceSpy = jasmine.createSpyObj('StaffService', ['searchStaff', 'createStaff', 'updateStaff']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    const locationSpy = jasmine.createSpyObj('Location', ['back']);
    const fileServiceSpy = jasmine.createSpyObj('FileService', ['uploadFiles', 'imageSrc']);
    fileServiceSpy.imageSrc.and.returnValue(of(''));
    const apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);

    staffServiceSpy.searchStaff.and.returnValue(of({
      success: true, data: { records: [], totalCount: 0 }, message: ''
    }));

    await TestBed.configureTestingModule({
      imports: [StaffOnboardingComponent, NoopAnimationsModule],
      providers: [
        { provide: StaffService, useValue: staffServiceSpy },
        { provide: ClientOnboardingService, useValue: jasmine.createSpyObj('ClientOnboardingService', ['sendOtp']) },
        { provide: Router, useValue: routerSpy },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Location, useValue: locationSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: FileService, useValue: fileServiceSpy },
        { provide: ApiService, useValue: apiSpy },
        ValidationPatternsService,
        ErrorMessagesService,
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(StaffOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize activeStep to 1', () => {
    expect(component.activeStep).toBe(1);
  });

  it('should have 4 steps', () => {
    expect(component.steps.length).toBe(4);
  });

  it('should have step titles: Identity, Contact, Employment, Address', () => {
    const titles = component.steps.map(s => s.title);
    expect(titles).toContain('Identity');
    expect(titles).toContain('Contact');
    expect(titles).toContain('Employment');
    expect(titles).toContain('Address');
  });

  it('should initialize isEditMode to false when no id in queryParams', () => {
    expect(component.isEditMode).toBeFalse();
  });

  it('should initialize isLoading to false', () => {
    expect(component.isLoading).toBeFalse();
  });

  it('should initialize isSaving to false', () => {
    expect(component.isSaving).toBeFalse();
  });

  it('should initialize profilePhotoFile to null', () => {
    expect(component.profilePhotoFile).toBeNull();
  });

  it('should have 8 hostel roles', () => {
    expect(component.hostelRoles.length).toBe(8);
    expect(component.hostelRoles).toContain('Cook / Chef');
    expect(component.hostelRoles).toContain('Accountant');
    expect(component.hostelRoles).toContain('Store keeper');
  });

  it('should have 3 employment types', () => {
    expect(component.employmentTypes).toEqual(['Full-time', 'Part-time', 'Contract']);
  });

  it('should have 3 genders', () => {
    expect(component.genders).toEqual(['Male', 'Female', 'Other']);
  });

  it('should have 2 shifts (DAY and NIGHT)', () => {
    expect(component.shifts.length).toBe(2);
    expect(component.shifts.map(s => s.id)).toContain('DAY');
    expect(component.shifts.map(s => s.id)).toContain('NIGHT');
  });

  it('should build staffForm with required controls', () => {
    expect(component.staffForm.get('firstName')).toBeTruthy();
    expect(component.staffForm.get('lastName')).toBeTruthy();
    expect(component.staffForm.get('phone')).toBeTruthy();
    expect(component.staffForm.get('role')).toBeTruthy();
    expect(component.staffForm.get('currentAddress')).toBeTruthy();
    expect(component.staffForm.get('permanentAddress')).toBeTruthy();
  });

  it('should default employmentType to Full-time', () => {
    expect(component.staffForm.get('employmentType')?.value).toBe('Full-time');
  });

  it('should default sameAsCurrentAddress to false', () => {
    expect(component.staffForm.get('sameAsCurrentAddress')?.value).toBeFalse();
  });

  it('nextStep() should not advance if step is invalid', () => {
    component.activeStep = 1;
    component.staffForm.get('firstName')?.setValue('');
    component.nextStep();
    expect(component.activeStep).toBe(1);
  });

  it('prevStep() should decrement activeStep', () => {
    component.activeStep = 2;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('prevStep() should not go below 1', () => {
    component.activeStep = 1;
    component.prevStep();
    expect(component.activeStep).toBe(1);
  });

  it('updateStepStatus() should mark steps correctly', () => {
    component.activeStep = 2;
    component.updateStepStatus();
    expect(component.steps[0].status).toBe('completed');
    expect(component.steps[1].status).toBe('active');
    expect(component.steps[2].status).toBe('pending');
  });

  it('setStep() should navigate to a previous step', () => {
    component.activeStep = 3;
    component.setStep(1);
    expect(component.activeStep).toBe(1);
  });

  it('isStepValid(1) returns false when firstName is empty', () => {
    component.staffForm.get('firstName')?.setValue('');
    expect(component.isStepValid(1)).toBeFalse();
  });

  it('isStepValid(3) requires role and salary (shift defaults to DAY)', () => {
    expect(component.isStepValid(3)).toBeFalse();
    component.staffForm.get('role')?.setValue('Cook / Chef');
    component.staffForm.get('basicSalary')?.setValue(15000);
    expect(component.isStepValid(3)).toBeTrue();
  });

  it('backToMain() should call location.back()', () => {
    const locationSpy = TestBed.inject(Location) as jasmine.SpyObj<Location>;
    component.backToMain();
    expect(locationSpy.back).toHaveBeenCalled();
  });

  it('ngOnDestroy() should not throw', () => {
    expect(() => component.ngOnDestroy()).not.toThrow();
  });

  it('should disable permanentAddress when sameAsCurrentAddress is true', () => {
    component.staffForm.get('currentAddress')?.patchValue({
      street: '123 Main St', city: 'Delhi', pincode: '110001'
    });
    component.staffForm.get('sameAsCurrentAddress')?.setValue(true);
    expect(component.staffForm.get('permanentAddress')?.disabled).toBeTrue();
  });

  it('should re-enable permanentAddress when sameAsCurrentAddress is set to false', () => {
    component.staffForm.get('sameAsCurrentAddress')?.setValue(true);
    component.staffForm.get('sameAsCurrentAddress')?.setValue(false);
    expect(component.staffForm.get('permanentAddress')?.enabled).toBeTrue();
  });
});

describe('StaffOnboardingComponent (edit mode)', () => {
  let component: StaffOnboardingComponent;
  let fixture: ComponentFixture<StaffOnboardingComponent>;
  let staffServiceSpy: jasmine.SpyObj<StaffService>;

  const mockActivatedRoute = {
    snapshot: {
      queryParamMap: {
        get: jasmine.createSpy('get').and.returnValue('staff-123')
      }
    }
  };

  beforeEach(async () => {
    staffServiceSpy = jasmine.createSpyObj('StaffService', ['searchStaff', 'getStaffById', 'createStaff', 'updateStaff']);
    staffServiceSpy.getStaffById.and.returnValue(of({
      success: true,
      data: {
        id: 'staff-123',
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1990-01-01',
        gender: 'MALE',
        aadharNumber: '123456789012',
        mobileNumber: '9876543210',
        email: 'john@test.com',
        emergencyContactName: 'Jane Doe',
        emergencyContactMobile: '9876543211',
        role: 'COOK',
        shiftType: 'DAY',
        salary: 15000,
        currentStreet: '10 Street',
        currentCity: 'Mumbai',
        currentPincode: '400001',
        permanentStreet: '10 Street',
        permanentCity: 'Mumbai',
        permanentPincode: '400001'
      } as any,
      message: ''
    } as any));

    await TestBed.configureTestingModule({
      imports: [StaffOnboardingComponent, NoopAnimationsModule],
      providers: [
        { provide: StaffService, useValue: staffServiceSpy },
        { provide: ClientOnboardingService, useValue: jasmine.createSpyObj('ClientOnboardingService', ['sendOtp']) },
        { provide: Router, useValue: jasmine.createSpyObj('Router', ['navigate']) },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: Location, useValue: jasmine.createSpyObj('Location', ['back']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
        { provide: FileService, useValue: jasmine.createSpyObj('FileService', { uploadFiles: of({}), imageSrc: of('') }) },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        ValidationPatternsService,
        ErrorMessagesService,
        ChangeDetectorRef
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(StaffOnboardingComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should set isEditMode to true when id in queryParams', () => {
    expect(component.isEditMode).toBeTrue();
  });

  it('should set staffId from queryParams', () => {
    expect(component.staffId).toBe('staff-123');
  });

  it('should load the staff record by id on init in edit mode', () => {
    expect(staffServiceSpy.getStaffById).toHaveBeenCalledWith('staff-123');
    expect(component.isLoading).toBeFalse();
  });

  it('should patch form with staff data, mapping backend role and gender codes', () => {
    expect(component.staffForm.get('firstName')?.value).toBe('John');
    expect(component.staffForm.get('lastName')?.value).toBe('Doe');
    expect(component.staffForm.get('gender')?.value).toBe('Male');
    expect(component.staffForm.get('role')?.value).toBe('Cook / Chef');
  });

  it('refuses blank names and under-age birth dates, and accepts apostrophes', () => {
    const first = component.staffForm.get('firstName')!;
    first.setValue('   ');
    expect(first.hasError('required')).toBeTrue();
    first.setValue("O'Brien-Rao");
    expect(first.valid).toBeTrue();
    expect(component.maxBirthDate.getFullYear()).toBe(new Date().getFullYear() - 18);
  });

  it('counts the bank fields only for payment by bank', () => {
    component.staffForm.patchValue({ role: 'Caretaker', basicSalary: 1, paymentType: 'Bank', accountNumber: '12' });
    expect(component.isStepValid(3)).toBeFalse();
    component.staffForm.patchValue({ paymentType: 'Cash' });
    expect(component.isStepValid(3)).toBeTrue();
  });
});
