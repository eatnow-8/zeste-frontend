import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { Subscription, of, firstValueFrom } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { StaffService, StaffMember } from './services/staff.service';
import { FileService } from '../../shared/services/file.service';
import { ApiService, apiErrorStatus } from '../../common-library/services/api.service';

import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatNativeDateModule, MatRippleModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { OtpDialogComponent } from '../outlet-onboarding/otp-dialog/otp-dialog.component';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';

/** Only spaces counts as empty. */
const notBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value && !control.value.trim() ? { required: true } : null;

const yearsAgo = (years: number): Date => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setHours(0, 0, 0, 0);
  return d;
};

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

@Component({
  selector: 'app-staff-onboarding',
  templateUrl: './staff-onboarding.component.html',
  styleUrls: ['./staff-onboarding.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatRadioModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatRippleModule,
    MatProgressSpinnerModule,
    MatDialogModule
  ]
})
export class StaffOnboardingComponent implements OnInit, OnDestroy {
  activeStep: number = 1;

  steps = [
    { id: 1, title: 'Identity', subtitle: 'Basic staff details', icon: 'bi bi-person', status: 'active' },
    { id: 2, title: 'Contact', subtitle: 'Communication info', icon: 'bi bi-telephone', status: 'pending' },
    { id: 3, title: 'Employment', subtitle: 'Work & Bank info', icon: 'bi bi-briefcase', status: 'pending' },
    { id: 4, title: 'Address', subtitle: 'Location details', icon: 'bi bi-geo-alt', status: 'pending' }
  ];

  staffForm!: FormGroup;
  isEditMode = false;
  staffId: string | null = null;
  isLoading = false;
  isSaving = false;
  profilePhotoFile: File | null = null;
  profilePhotoPreview: string | null = null;
  photoError = '';
  loadFailed = false;

  /** Staff are adults. */
  readonly maxBirthDate = yearsAgo(18);
  readonly minBirthDate = yearsAgo(100);

  isEmailVerified = false;
  emailLocked = false;
  verifyingEmail = false;

  hostelRoles = [
    'Hostel Warden',
    'Property Manager',
    'Caretaker',
    'Cook / Chef',
    'Security Guard',
    'Housekeeping Staff',
    'Accountant',
    'Store keeper'
  ];

  employmentTypes = [
    'Full-time',
    'Part-time',
    'Contract'
  ];

  genders = ['Male', 'Female', 'Other'];

  shifts = [
    { id: 'DAY', name: 'Day Shift', time: '8:00 AM - 8:00 PM' },
    { id: 'NIGHT', name: 'Night Shift', time: '8:00 PM - 8:00 AM' }
  ];

  paymentTypes = ['Cash', 'Online', 'Bank'];

  private subscriptions: Subscription[] = [];

  constructor(
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    public router: Router,
    private route: ActivatedRoute,
    private location: Location,
    private staffService: StaffService,
    private fileService: FileService,
    private apiService: ApiService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
    private onboardingService: ClientOnboardingService
  ) { }

  ngOnInit(): void {
    this.staffId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = !!this.staffId;
    this.initializeForm();
    this.setupFormListeners();
    if (this.isEditMode) {
      this.fetchStaffData();
    }
  }

  fetchStaffData(): void {
    if (!this.staffId) return;

    this.isLoading = true;
    this.loadFailed = false;
    this.staffService.getStaffById(this.staffId).subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.success && res.data) {
          this.patchStaffData(res.data);
        } else {
          // The interceptor shows the reason. An empty form here could be saved over the record.
          this.loadFailed = true;
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoading = false;
        this.loadFailed = true;
        this.cdr.markForCheck();
      }
    });
  }

  private patchStaffData(staff: StaffMember): void {
    // The stored value is a file key, not a URL.
    this.fileService.imageSrc(staff.profilePhotoUrl || '').subscribe(src => {
      if (!this.profilePhotoFile) this.profilePhotoPreview = src || null;
      this.cdr.markForCheck();
    });

    // Helper to map backend roles to our display roles
    const roleMapping: { [key: string]: string } = {
      'WARDEN': 'Hostel Warden',
      'MANAGER': 'Property Manager',
      'CARETAKER': 'Caretaker',
      'COOK': 'Cook / Chef',
      'SECURITY': 'Security Guard',
      'HOUSEKEEPING': 'Housekeeping Staff',
      'ACCOUNTANT': 'Accountant',
      'STORE_KEEPER': 'Store keeper'
    };

    const mappedRole = roleMapping[staff.role] || staff.role;

    this.staffForm.patchValue({
      firstName: staff.firstName,
      lastName: staff.lastName,
      dateOfBirth: staff.dateOfBirth ? new Date(staff.dateOfBirth) : null,
      gender: staff.gender === 'MALE' ? 'Male' : staff.gender === 'FEMALE' ? 'Female' : 'Other',
      aadharNumber: staff.aadharNumber,
      phone: staff.mobileNumber,
      email: staff.email,
      emergencyContactName: staff.emergencyContactName,
      emergencyContactPhone: staff.emergencyContactMobile,
      role: mappedRole,
      // Some old records hold the label "Day Shift" instead of DAY.
      assignedShift: String(staff.shiftType || 'DAY').toUpperCase().replace(' SHIFT', ''),
      basicSalary: staff.salary,
      paymentType: staff.paymentType || (staff.accountNumber ? 'Bank' : 'Cash'),
      bankName: staff.bankName,
      accountNumber: staff.accountNumber,
      ifscCode: staff.ifscCode,
      currentAddress: {
        street: staff.currentStreet,
        city: staff.currentCity,
        pincode: staff.currentPincode
      },
      permanentAddress: {
        street: staff.permanentStreet,
        city: staff.permanentCity,
        pincode: staff.permanentPincode
      },
      profilePhotoUrl: staff.profilePhotoUrl
    });

    this.isEmailVerified = !!staff.emailVerified;
    // The email is the sign-in name and cannot be changed.
    this.emailLocked = !!staff.email;

    // Check if addresses are same
    const isSame = 
      staff.currentStreet === staff.permanentStreet && 
      staff.currentCity === staff.permanentCity && 
      staff.currentPincode === staff.permanentPincode;
    
    if (isSame) {
      this.staffForm.patchValue({ sameAsCurrentAddress: true });
    }
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  private initializeForm(): void {
    this.staffForm = this.fb.group({
      // Identity
      firstName: ['', [notBlank, Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.PERSON_NAME)]],
      lastName: ['', [notBlank, Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.PERSON_NAME)]],
      dateOfBirth: [null, Validators.required],
      gender: ['', Validators.required],
      aadharNumber: ['', [Validators.required, Validators.pattern(this.validationPatterns.IDENTITY.AADHAR)]],

      // Contact
      phone: ['', [Validators.required, Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],
      email: ['', [Validators.required, Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]],
      emergencyContactName: ['', [notBlank, Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.PERSON_NAME)]],
      emergencyContactPhone: ['', [Validators.required, Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],

      // Employment
      role: ['', Validators.required],
      employmentType: ['Full-time', Validators.required],
      assignedShift: ['DAY', Validators.required],
      joiningDate: [new Date(), Validators.required],
      basicSalary: [null, [Validators.required, Validators.min(0)]],
      paymentType: ['Cash', Validators.required],

      // Bank
      bankName: ['', [Validators.maxLength(100)]],
      accountNumber: ['', [Validators.pattern(this.validationPatterns.FINANCIAL.ACCOUNT_NUMBER)]],
      ifscCode: ['', [Validators.pattern(this.validationPatterns.FINANCIAL.IFSC)]],

      // Address
      currentAddress: this.fb.group({
        street: ['', [notBlank, Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
        city: ['', [notBlank, Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
        pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]]
      }),
      permanentAddress: this.fb.group({
        street: ['', [notBlank, Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
        city: ['', [notBlank, Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
        pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]]
      }),
      sameAsCurrentAddress: [false],
      profilePhotoUrl: ['']
    });
  }

  private setupFormListeners(): void {
    const addressSub = this.staffForm.get('sameAsCurrentAddress')?.valueChanges.subscribe(same => {
      if (same) {
        const current = this.staffForm.get('currentAddress')?.value;
        this.staffForm.get('permanentAddress')?.patchValue(current);
        this.staffForm.get('permanentAddress')?.disable();
      } else {
        this.staffForm.get('permanentAddress')?.enable();
      }
    });
    if (addressSub) this.subscriptions.push(addressSub);

    const emailSub = this.staffForm.get('email')?.valueChanges.subscribe(() => {
      if (this.isEmailVerified) {
        this.isEmailVerified = false;
        this.cdr.markForCheck();
      }
    });
    if (emailSub) this.subscriptions.push(emailSub);

    // Hidden bank fields must not block the form, so they count only for payment by bank.
    const paymentType = this.staffForm.get('paymentType')!;
    const toggleBank = (type: string) => ['bankName', 'accountNumber', 'ifscCode'].forEach(name => {
      const control = this.staffForm.get(name)!;
      if (type === 'Bank') control.enable();
      else control.disable();
    });
    toggleBank(paymentType.value);
    this.subscriptions.push(paymentType.valueChanges.subscribe(toggleBank));

    // The field shows capitals, so keep them in the value too.
    const ifsc = this.staffForm.get('ifscCode')!;
    this.subscriptions.push(ifsc.valueChanges.subscribe((v: string) => {
      if (v && v !== v.toUpperCase()) ifsc.setValue(v.toUpperCase());
    }));
  }

  /**
   * Get error message for a form control
   */
  getErrorMessage(controlName: string, groupName?: string): string {
    let control;
    if (groupName) {
      control = this.staffForm.get(groupName)?.get(controlName);
    } else {
      control = this.staffForm.get(controlName);
    }

    if (control && control.errors && control.touched) {
      const errorKey = Object.keys(control.errors)[0];
      if (errorKey === 'pattern' && ['firstName', 'lastName', 'emergencyContactName'].includes(controlName)) {
        return "Use only letters, spaces, apostrophes ('), hyphens (-) and dots";
      }
      return this.errorMessages.getErrorMessage(controlName, errorKey, control.errors[errorKey]);
    }
    return '';
  }

  get birthDateError(): string {
    const control = this.staffForm.get('dateOfBirth');
    // A date that does not exist also reads as empty, so this comes first.
    if (control?.hasError('matDatepickerParse')) return 'Enter a valid date';
    if (control?.hasError('matDatepickerMax')) return 'Staff must be at least 18 years old';
    if (control?.hasError('matDatepickerMin')) return 'Enter a birth date within the last 100 years';
    return 'Date of birth is required';
  }

  // Navigation
  setStep(stepId: number) {
    // Going forward, every earlier step has to be right.
    if (stepId < this.activeStep || this.steps.every(s => s.id >= stepId || this.isStepValid(s.id))) {
      this.activeStep = stepId;
      this.updateStepStatus();
    }
  }

  isStepValid(stepId: number): boolean {
    if (stepId === 1) {
      return !!(
        this.staffForm.get('firstName')?.valid &&
        this.staffForm.get('lastName')?.valid &&
        this.staffForm.get('dateOfBirth')?.valid &&
        this.staffForm.get('gender')?.valid &&
        this.staffForm.get('aadharNumber')?.valid
      );
    }
    if (stepId === 2) {
      return !!(
        this.staffForm.get('phone')?.valid &&
        this.staffForm.get('email')?.valid &&
        this.staffForm.get('emergencyContactName')?.valid &&
        this.staffForm.get('emergencyContactPhone')?.valid
      );
    }
    if (stepId === 3) {
      // "not invalid": the bank fields are disabled unless paying by bank.
      return ['role', 'assignedShift', 'basicSalary', 'paymentType', 'bankName', 'accountNumber', 'ifscCode']
        .every(name => !this.staffForm.get(name)?.invalid);
    }
    if (stepId === 4) {
      return this.staffForm.valid;
    }
    return true;
  }

  verifyEmail(): void {
    const email = this.staffForm.get('email')?.value;
    if (!email || this.staffForm.get('email')?.invalid) return;

    this.verifyingEmail = true;
    this.cdr.markForCheck();

    this.onboardingService.sendOtp(email, 'STAFF_EMAIL_VERIFY').subscribe({
      next: (res) => {
        this.verifyingEmail = false;
        if (res.success) {
          this.openOtpDialog(email);
        } else {
          this.apiService.openSnackBar(res.message || 'Failed to send verification code', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.verifyingEmail = false;
        this.apiService.openSnackBar(err.message || 'Error sending verification code', 'ERROR');
        this.cdr.markForCheck();
      }
    });
  }

  private openOtpDialog(email: string): void {
    const dialogRef = this.dialog.open(OtpDialogComponent, {
      width: '450px',
      disableClose: false,
      data: { email: email, purpose: 'STAFF_EMAIL_VERIFY' }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result && result.verified) {
        this.isEmailVerified = true;
        this.apiService.openSnackBar('Email verified successfully!', 'SUCCESS');
        this.cdr.markForCheck();
      } else if (result === 'edit') {
        // User wants to edit email - focusing it
        const emailInput = document.querySelector('input[formControlName="email"]') as HTMLInputElement;
        if (emailInput) emailInput.focus();
      }
    });
  }

  nextStep() {
    if (this.isStepValid(this.activeStep)) {
      if (this.activeStep < this.steps.length) {
        this.steps[this.activeStep - 1].status = 'completed';
        this.activeStep++;
        this.steps[this.activeStep - 1].status = 'active';
      } else {
        this.onSave();
      }
    } else {
      this.snackBar.open('Please complete required fields.', 'Close', { duration: 2000 });
    }
  }

  prevStep() {
    if (this.activeStep > 1) {
      this.activeStep--;
      this.updateStepStatus();
    }
  }

  updateStepStatus() {
    this.steps.forEach(step => {
      if (step.id < this.activeStep) step.status = 'completed';
      else if (step.id === this.activeStep) step.status = 'active';
      else step.status = 'pending';
    });
  }

  async onSave() {
    if (this.staffForm.invalid) {
      this.snackBar.open('Please fill all required fields correctly.', 'Close', { duration: 3000 });
      return;
    }

    this.isSaving = true;

    try {
      // 1. Upload Profile Photo if selected
      if (this.profilePhotoFile) {
        const uploadRes = await firstValueFrom(this.fileService.uploadFiles([this.profilePhotoFile]));
        if (!uploadRes?.success || !uploadRes.data?.length) {
          // The interceptor shows the reason. Saving now would silently drop the chosen photo.
          this.isSaving = false;
          this.cdr.markForCheck();
          return;
        }
        this.staffForm.patchValue({ profilePhotoUrl: uploadRes.data[0] });
        this.profilePhotoFile = null;
      }

      // 2. Prepare Payload
      const formValue = this.staffForm.getRawValue();

      // Reverse role mapping from display to backend enum
      const roleMappingInv: { [key: string]: string } = {
        'Hostel Warden': 'WARDEN',
        'Property Manager': 'MANAGER',
        'Caretaker': 'CARETAKER',
        'Cook / Chef': 'COOK',
        'Security Guard': 'SECURITY',
        'Housekeeping Staff': 'HOUSEKEEPING',
        // zestecore maps these to UAM roles: ACCOUNTANT -> FINANCE_MANAGER, STORE_KEEPER -> INVENTORY_MANAGER
        'Accountant': 'ACCOUNTANT',
        'Store keeper': 'STORE_KEEPER'
      };

      const byBank = formValue.paymentType === 'Bank';
      const staffPayload: StaffMember = {
        firstName: formValue.firstName.trim(),
        lastName: formValue.lastName.trim(),
        dateOfBirth: this.formatDate(formValue.dateOfBirth),
        gender: formValue.gender.toUpperCase(),
        aadharNumber: formValue.aadharNumber,
        profilePhotoUrl: formValue.profilePhotoUrl,
        mobileNumber: formValue.phone,
        email: formValue.email,
        emergencyContactName: formValue.emergencyContactName,
        emergencyContactMobile: formValue.emergencyContactPhone,
        role: roleMappingInv[formValue.role] || formValue.role,
        shiftType: formValue.assignedShift,
        salary: formValue.basicSalary,
        paymentType: formValue.paymentType,
        // Not sent for cash or online, so stored bank details stay as they are.
        bankName: byBank ? formValue.bankName : undefined,
        accountNumber: byBank ? formValue.accountNumber : undefined,
        ifscCode: byBank ? formValue.ifscCode : undefined,
        currentStreet: formValue.currentAddress.street,
        currentCity: formValue.currentAddress.city,
        currentPincode: formValue.currentAddress.pincode,
        permanentStreet: formValue.sameAsCurrentAddress ? formValue.currentAddress.street : formValue.permanentAddress.street,
        permanentCity: formValue.sameAsCurrentAddress ? formValue.currentAddress.city : formValue.permanentAddress.city,
        permanentPincode: formValue.sameAsCurrentAddress ? formValue.currentAddress.pincode : formValue.permanentAddress.pincode
      };

      // 3. Call API
      let obs$;
      if (this.isEditMode && this.staffId) {
        staffPayload.id = this.staffId;
        obs$ = this.staffService.updateStaff(staffPayload as StaffMember & { id: string });
      } else {
        obs$ = this.staffService.createStaff(staffPayload);
      }

      obs$.subscribe({
        next: (res) => {
          this.isSaving = false;
          if (res.success) {
            this.snackBar.open(res.message || 'Staff member saved successfully!', 'Close', { duration: 3000 });
            this.router.navigate(['/core/staff-onboarding-getAll']); // Redirect to list
          } else {
            this.snackBar.open(res.message || 'Failed to save staff member.', 'Close', { duration: 5000 });
          }
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.isSaving = false;
          // ApiService already showed the reason. A lost reply may still have saved: open the list to show the truth.
          if (apiErrorStatus(err) === 0) {
            this.router.navigate(['/core/staff-onboarding-getAll']);
          }
          this.cdr.markForCheck();
        }
      });

    } catch (error) {
      console.error('Submission failed:', error);
      // ApiService already showed the reason.
      this.isSaving = false;
      this.cdr.markForCheck();
    }
  }

  private formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    let month = '' + (d.getMonth() + 1);
    let day = '' + d.getDate();
    const year = d.getFullYear();

    if (month.length < 2) month = '0' + month;
    if (day.length < 2) day = '0' + day;

    return [year, month, day].join('-');
  }

  backToMain() {
    this.location.back();
  }

  onProfilePhotoSelect(event: any) {
    const file: File | undefined = event.target.files[0];
    event.target.value = '';
    if (file) {
      this.photoError = !['image/jpeg', 'image/png'].includes(file.type)
        ? 'Choose a JPG or PNG picture'
        : file.size > MAX_PHOTO_BYTES ? 'The picture must be 2 MB or smaller' : '';
      if (this.photoError) return;
      this.profilePhotoFile = file;
      const reader = new FileReader();
      reader.onload = () => {
        this.profilePhotoPreview = reader.result as string;
        this.cdr.markForCheck();
      };
      reader.readAsDataURL(file);
    }
  }
}