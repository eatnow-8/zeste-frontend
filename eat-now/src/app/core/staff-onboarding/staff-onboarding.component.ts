import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { Subscription } from 'rxjs';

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

@Component({
  selector: 'app-staff-onboarding',
  templateUrl: './staff-onboarding.component.html',
  styleUrls: ['./staff-onboarding.component.scss'],
  standalone: true,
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
    MatProgressSpinnerModule
  ]
})
export class StaffOnboardingComponent implements OnInit, OnDestroy {
  activeStep: number = 1;

  steps = [
    { id: 1, title: 'Identity', subtitle: 'Basic staff details', icon: 'bi bi-person-fill', status: 'active' },
    { id: 2, title: 'Contact', subtitle: 'Communication info', icon: 'bi bi-telephone-fill', status: 'pending' },
    { id: 3, title: 'Employment', subtitle: 'Work & Bank info', icon: 'bi bi-briefcase-fill', status: 'pending' },
    { id: 4, title: 'Address', subtitle: 'Location details', icon: 'bi bi-geo-alt-fill', status: 'pending' }
  ];

  staffForm!: FormGroup;
  isEditMode = false;
  staffId: string | null = null;
  isLoading = false;
  isSaving = false;
  profilePhotoPreview: string | null = null;

  hostelRoles = [
    'Hostel Warden',
    'Property Manager',
    'Caretaker',
    'Cook / Chef',
    'Security Guard',
    'Housekeeping Staff'
  ];

  employmentTypes = [
    'Full-time',
    'Part-time',
    'Contract'
  ];

  genders = ['Male', 'Female', 'Other'];

  shifts = [
    { name: 'Day Shift', time: '8:00 AM - 8:00 PM' },
    { name: 'Night Shift', time: '8:00 PM - 8:00 AM' }
  ];

  private subscriptions: Subscription[] = [];

  constructor(
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    public router: Router,
    private route: ActivatedRoute,
    private location: Location,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService
  ) { }

  ngOnInit(): void {
    this.staffId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.staffId;
    this.initializeForm();
    this.setupFormListeners();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }

  private initializeForm(): void {
    this.staffForm = this.fb.group({
      // Identity
      firstName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
      lastName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
      dateOfBirth: [null, Validators.required],
      gender: ['', Validators.required],
      aadharNumber: ['', [Validators.required, Validators.pattern(this.validationPatterns.IDENTITY.AADHAR)]],

      // Contact
      phone: ['', [Validators.required, Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],
      email: ['', [Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]],
      emergencyContactName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.FULL_NAME)]],
      emergencyContactPhone: ['', [Validators.required, Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],

      // Employment
      role: ['', Validators.required],
      employmentType: ['Full-time', Validators.required],
      assignedShift: ['Day Shift', Validators.required],
      joiningDate: [new Date(), Validators.required],
      basicSalary: [null, [Validators.required, Validators.min(0)]],

      // Bank
      bankName: ['', [Validators.maxLength(100)]],
      accountNumber: ['', [Validators.pattern(this.validationPatterns.FINANCIAL.ACCOUNT_NUMBER)]],
      ifscCode: ['', [Validators.pattern(this.validationPatterns.FINANCIAL.IFSC)]],

      // Address
      currentAddress: this.fb.group({
        street: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
        city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
        pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]]
      }),
      permanentAddress: this.fb.group({
        street: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
        city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
        pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]]
      }),
      sameAsCurrentAddress: [false]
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
      return this.errorMessages.getErrorMessage(controlName, errorKey, control.errors[errorKey]);
    }
    return '';
  }

  // Navigation
  setStep(stepId: number) {
    if (stepId < this.activeStep || this.isStepValid(this.activeStep)) {
      this.activeStep = stepId;
      this.updateStepStatus();
    }
  }

  isStepValid(stepId: number): boolean {
    // Basic validation per step
    if (stepId === 1) {
      return this.staffForm.get('firstName')!.valid &&
        this.staffForm.get('lastName')!.valid &&
        this.staffForm.get('dateOfBirth')!.valid;
    }
    if (stepId === 2) {
      return this.staffForm.get('phone')!.valid &&
        this.staffForm.get('emergencyContactName')!.valid;
    }
    return true;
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

  onSave(): void {
    if (this.staffForm.valid) {
      this.isSaving = true;
      setTimeout(() => {
        this.isSaving = false;
        this.snackBar.open('Staff onboarded successfully!', 'Close', { duration: 3000 });
        this.router.navigate(['/staff']);
      }, 1500);
    }
  }

  backToMain() {
    this.location.back();
  }

  onProfilePhotoSelect(event: any) {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => this.profilePhotoPreview = reader.result as string;
      reader.readAsDataURL(file);
    }
  }
}