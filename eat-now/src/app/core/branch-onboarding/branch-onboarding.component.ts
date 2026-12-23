import { LegalLinkComponent } from '../../shared/legal-link/legal-link.component';
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute } from '@angular/router';
import { FormGroup, FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { Subject, forkJoin, of } from 'rxjs';
import { takeUntil, take, map, catchError } from 'rxjs/operators';
import { HostelService } from '../../shared/services/hostel.service';
import { FileService } from '../../shared/services/file.service';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ClientOnboardingRequest } from '../outlet-onboarding/models/onboarding.models';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { OtpDialogComponent } from '../outlet-onboarding/otp-dialog/otp-dialog.component';
import { AcknowledgementDialogComponent } from '../outlet-onboarding/acknowledgement-dialog/acknowledgement-dialog.component';
import { PreferenceService } from '../../common-library/services/preference.service';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRippleModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MaskInputDirective } from '../../shared/pipes/mask-input.directive';

interface PhotoUpload {
  file: File;
  preview: string;
}

@Component({
  selector: 'app-branch-onboarding',
  templateUrl: './branch-onboarding.component.html',
  styleUrl: './branch-onboarding.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LegalLinkComponent,
    CommonModule,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatCheckboxModule,
    MatRippleModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MaskInputDirective
  ]
})
export class BranchOnboardingComponent implements OnInit, OnDestroy {
  activeStep: number = 1;
  isTermsAccepted = false;

  steps = [
    { id: 1, title: 'Owner Details', subtitle: 'Personal information', icon: 'bi bi-person', status: 'active' },
    { id: 2, title: 'Branch Details', subtitle: 'Basic branch info', icon: 'bi bi-building', status: 'pending' },
    { id: 3, title: 'License & Property', subtitle: 'Legal certifications', icon: 'bi bi-file-earmark-check', status: 'pending' }
  ];

  ownerForm!: FormGroup;
  hostelForm!: FormGroup;
  licenseForm!: FormGroup;

  saving = false;
  isEmailVerified = false;
  verifyingEmail = false;
  hostelPhotos: PhotoUpload[] = [];
  fssaiDocument: File | null = null;
  parentClientId: string | null = null;

  // Subscription cleanup
  private destroy$ = new Subject<void>();

  indianStates = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh'
  ];

  filteredIndianStates = [...this.indianStates];
  stateSearchQuery = '';

  constructor(
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    public router: Router,
    private route: ActivatedRoute,
    private hostelService: HostelService,
    private fileService: FileService,
    private clientOnboardingService: ClientOnboardingService,
    private preferenceService: PreferenceService,
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    // Build the forms first: the template binds to them even while we redirect away.
    this.initForms();
    this.parentClientId = this.preferenceService.getClientId();
    if (!this.parentClientId) {
      this.snackBar.open('Session expired. Please login again.', 'Close', { duration: 3000 });
      this.router.navigate(['/auth/login']);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  setStep(stepId: number) {
    // If trying to go to a future step, check if all steps before it are valid
    if (stepId > this.activeStep) {
      // Check current step first
      if (!this.isStepValid(this.activeStep)) {
        this.markCurrentFormAsTouched();
        let errorMsg = 'Please fill all required fields in the current step first.';
        if (this.activeStep === 1 && !this.isEmailVerified) {
          errorMsg = 'Please verify your email address first.';
        }
        this.snackBar.open(errorMsg, 'Close', { duration: 3000 });
        this.cdr.markForCheck();
        return;
      }

      // Check all intermediate steps
      for (let i = 1; i < stepId; i++) {
        if (!this.isStepValid(i)) {
          this.activeStep = i; // Move to the first invalid step
          this.markCurrentFormAsTouched();
          this.updateStepStatus();
          this.snackBar.open(`Please complete ${this.steps[i - 1].title} first.`, 'Close', { duration: 3000 });
          this.cdr.markForCheck();
          return;
        }
      }
    }

    // Allow navigation
    this.activeStep = stepId;
    this.updateStepStatus();
    this.cdr.markForCheck();
  }

  isStepValid(stepId: number): boolean {
    if (stepId === 1) return this.ownerForm.valid && this.isEmailVerified;
    if (stepId === 2) return this.hostelForm.valid;
    if (stepId === 3) return this.licenseForm.valid;
    return true;
  }

  verifyEmail() {
    const email = this.ownerForm.get('email')?.value;
    if (this.ownerForm.get('email')?.invalid || !email) {
      this.snackBar.open('Please enter a valid email address first', 'Close', { duration: 3000 });
      return;
    }

    this.verifyingEmail = true;
    this.cdr.markForCheck();
    this.clientOnboardingService.sendOtp(email, 'EMAIL_VERIFY').subscribe({
      next: (res) => {
        this.verifyingEmail = false;
        if (res.success) {
          const dialogRef = this.dialog.open(OtpDialogComponent, {
            width: '500px',
            maxWidth: '98vw',
            disableClose: true,
            data: { email: email, purpose: 'EMAIL_VERIFY' }
          });

          dialogRef.afterClosed().subscribe(result => {
            if (result?.verified) {
              this.isEmailVerified = true;
              this.ownerForm.get('email')?.disable({ emitEvent: false });
              this.snackBar.open(result.message || 'Email verified successfully!', 'Close', { duration: 3000 });
            }
            this.cdr.detectChanges();
          });
        } else {
          this.snackBar.open(res.message || 'Failed to send OTP', 'Close', { duration: 3000 });
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.verifyingEmail = false;
        this.snackBar.open(err.message || 'Failed to send OTP', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  nextStep() {
    if (this.isStepValid(this.activeStep)) {
      if (this.activeStep < this.steps.length) {
        this.steps[this.activeStep - 1].status = 'completed';
        this.activeStep++;
        this.steps[this.activeStep - 1].status = 'active';
        this.updateStepStatus();
        this.cdr.markForCheck();
      } else {
        this.submitOnboarding();
      }
    } else {
      this.markCurrentFormAsTouched();
      let errorMsg = this.errorMessages.REQUIRED.DEFAULT + ' Please check all required fields.';
      
      if (this.activeStep === 1 && !this.isEmailVerified) {
        errorMsg = 'Please verify your email address first.';
      }
      
      this.snackBar.open(errorMsg, 'Close', { duration: 3000 });
      this.cdr.markForCheck();
    }
  }

  private markCurrentFormAsTouched(): void {
    let currentForm: FormGroup | null = null;
    switch (this.activeStep) {
      case 1: currentForm = this.ownerForm; break;
      case 2: currentForm = this.hostelForm; break;
      case 3: currentForm = this.licenseForm; break;
    }
    if (currentForm) {
      Object.keys(currentForm.controls).forEach(key => {
        currentForm!.get(key)?.markAsTouched();
      });
    }
  }

  prevStep() {
    if (this.activeStep > 1) {
      this.activeStep--;
      this.updateStepStatus();
      this.cdr.markForCheck();
    }
  }

  updateStepStatus() {
    this.steps.forEach(step => {
      if (step.id < this.activeStep) {
        step.status = this.isStepValid(step.id) ? 'completed' : 'pending';
      } else if (step.id === this.activeStep) {
        step.status = 'active';
      } else {
        step.status = 'pending';
      }
    });
  }

  /**
   * Filter states based on search query
   */
  filterStates(event: Event): void {
    const query = (event.target as HTMLInputElement).value.toLowerCase();
    this.stateSearchQuery = query;
    this.filteredIndianStates = this.indianStates.filter(state =>
      state.toLowerCase().includes(query)
    );
    this.cdr.markForCheck();
  }

  /**
   * Clear state search and reset list
   */
  clearStateSearch(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.stateSearchQuery = '';
    this.filteredIndianStates = [...this.indianStates];
    this.cdr.markForCheck();
  }

  /**
   * Clear the selected state
   */
  clearStateSelection(event: Event): void {
    event.stopPropagation();
    this.hostelForm.get('state')?.setValue('');
    this.cdr.markForCheck();
  }

  /**
   * Handle dropdown opening for focus
   */
  onSearchOpened(opened: boolean, inputElement: HTMLInputElement): void {
    if (opened) {
      setTimeout(() => inputElement.focus(), 0);
    } else {
      this.clearStateSearch();
    }
  }

  private initForms(): void {
    // Owner Form
    this.ownerForm = this.fb.group({
      fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.FULL_NAME)]],
      email: ['', [Validators.required, Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]],
      phone: ['', [Validators.required, Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],
      aadharNumber: ['', [Validators.pattern(this.validationPatterns.IDENTITY.AADHAR_PLAIN)]],
      panNumber: ['', [Validators.pattern(this.validationPatterns.IDENTITY.PAN)]]
    });

    // Branch Details Form
    this.hostelForm = this.fb.group({
      hostelName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.BUSINESS_NAME)]],
      hostelType: ['', Validators.required],
      addressLine1: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
      city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
      state: ['', Validators.required],
      pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]]
    });

    this.ownerForm.get('email')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (this.isEmailVerified) {
        this.isEmailVerified = false;
      }
    });

    // License Form
    this.licenseForm = this.fb.group({
      propertyType: ['', Validators.required],
      hasFoodLicense: [false],
      fssaiNumber: [''],
      termsAccepted: [false, Validators.requiredTrue],
      /** The acknowledgement version accepted just now; sent with the request. */
      acknowledgementVersion: [null as number | null]
    });

    this.licenseForm.get('hasFoodLicense')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(hasFoodLicense => {
        const fssaiNumberControl = this.licenseForm.get('fssaiNumber');
        if (hasFoodLicense) {
          fssaiNumberControl?.setValidators([Validators.required, Validators.minLength(14), Validators.maxLength(14), Validators.pattern(this.validationPatterns.LICENSE.FSSAI)]);
        } else {
          fssaiNumberControl?.clearValidators();
          fssaiNumberControl?.setValue('');
        }
        fssaiNumberControl?.updateValueAndValidity();
      });
  }

  /**
   * Handle the Terms & Conditions checkbox interaction
   * Opens the acknowledgement dialog before checking the box
   */
  onTermsClick(event?: Event): void {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    const control = this.licenseForm.get('termsAccepted');
    if (!control) return;

    // IF ATTEMPTING TO UNCHECK: toggle immediately
    if (this.isTermsAccepted) {
      this.isTermsAccepted = false;
      control.setValue(false);
      this.licenseForm.get('acknowledgementVersion')?.setValue(null);
      this.cdr.markForCheck();
      this.cdr.detectChanges();
      return;
    }

    // IF ATTEMPTING TO CHECK: open acknowledgment dialog
    const dialogRef = this.dialog.open(AcknowledgementDialogComponent, {
      width: '600px',
      maxWidth: '95vw',
      disableClose: true,
      panelClass: 'acknowledgement-dialog-panel'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (typeof result === 'number') {
        this.licenseForm.get('acknowledgementVersion')?.setValue(result);
        setTimeout(() => {
          this.isTermsAccepted = true;
          control.setValue(true);
          control.markAsDirty();
          control.markAsTouched();
          this.cdr.markForCheck();
          this.cdr.detectChanges();
        }, 50);
      } else {
        this.isTermsAccepted = false;
        this.licenseForm.get('acknowledgementVersion')?.setValue(null);
        control.setValue(false);
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      }
    });
  }

  onPhotosSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      const remainingSlots = 5 - this.hostelPhotos.length;
      const filesToAdd = Array.from(input.files).slice(0, remainingSlots);
      filesToAdd.forEach(file => {
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = (e: ProgressEvent<FileReader>) => {
            this.hostelPhotos.push({ file: file, preview: e.target?.result as string });
            this.cdr.markForCheck();
          };
          reader.readAsDataURL(file);
        }
      });
    }
    input.value = '';
  }

  removePhoto(index: number): void {
    this.hostelPhotos.splice(index, 1);
  }

  onFssaiDocSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.fssaiDocument = input.files[0];
    }
  }

  submitOnboarding(): void {
    if (this.saving) return;

    if (!this.isEmailVerified) {
      this.snackBar.open('Please verify your email address before submitting.', 'Close', { duration: 4000 });
      this.activeStep = 1;
      this.updateStepStatus();
      this.cdr.markForCheck();
      return;
    }

    this.saving = true;
    this.cdr.markForCheck();

    const photoFiles = this.hostelPhotos.map(p => p.file);
    const photoUpload$ = photoFiles.length > 0
      ? this.fileService.uploadFiles(photoFiles).pipe(
          map((res: any) => (res?.success && res.data?.length > 0 ? res.data as string[] : [])),
          catchError(() => of([]))
        )
      : of([]);

    const fssaiUpload$ = (this.fssaiDocument && this.licenseForm.get('hasFoodLicense')?.value)
      ? this.fileService.uploadFiles([this.fssaiDocument]).pipe(
          map((res: any) => (res?.success && res.data?.length > 0 ? res.data[0] as string : '')),
          catchError(() => of(''))
        )
      : of('');

    forkJoin({
      photos: photoUpload$,
      fssaiDoc: fssaiUpload$
    }).pipe(
      takeUntil(this.destroy$)
    ).subscribe(({ photos, fssaiDoc }) => {
      const onboardingRequest = this.clientOnboardingService.buildOnboardingRequest(
        this.ownerForm.getRawValue(),
        this.hostelForm.getRawValue(),
        this.licenseForm.getRawValue(),
        photos,
        this.parentClientId || undefined
      );

      this.clientOnboardingService.submitOnboarding(onboardingRequest)
        .pipe(take(1), takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            this.saving = false;
            if (response.success) {
              this.snackBar.open('Branch added successfully!', 'Close', { duration: 3000, panelClass: ['success-snackbar'] });
              this.router.navigate(['/core/branches-management']);
            } else {
              this.snackBar.open(response.message || 'Submission failed.', 'Close', { duration: 3000, panelClass: ['error-snackbar'] });
            }
            this.cdr.markForCheck();
          },
          error: (error) => {
            this.saving = false;
            this.snackBar.open(error.message || 'Failed to submit. Please try again.', 'Close', { duration: 4000, panelClass: ['error-snackbar'] });
            this.cdr.markForCheck();
          }
        });
    });
  }
}
