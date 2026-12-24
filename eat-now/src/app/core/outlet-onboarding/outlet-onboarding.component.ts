import { SignupService } from '../../shared/services/signup.service';
import { LegalLinkComponent } from '../../shared/legal-link/legal-link.component';
import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, ViewChild, ElementRef } from '@angular/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { Subject, forkJoin, of } from 'rxjs';
import { takeUntil, take, map, catchError } from 'rxjs/operators';
import { HostelService } from '../../shared/services/hostel.service';
import { FileService } from '../../shared/services/file.service';
import { ClientOnboardingService } from './services/client-onboarding.service';
import { ClientOnboardingRequest, ClientOnboardingResponse } from './models/onboarding.models';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { OtpDialogComponent } from './otp-dialog/otp-dialog.component';
import { AcknowledgementDialogComponent } from './acknowledgement-dialog/acknowledgement-dialog.component';
import { LoginService } from '../../auth/login.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';





interface PhotoUpload {
  file: File;
  preview: string;
  /** Server file key of an already-saved photo (preview is then a data URL loaded from it). */
  key?: string;
}

export interface RoomDetails {
  roomNumber: string;
  type: string;
  monthlyRent: number | null;
  securityDeposit: number | null;
  floor: string | null;
  beds: number | null;
  status: string;
  description: string;
  amenities: string[];
}

import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckbox, MatCheckboxModule } from '@angular/material/checkbox';
import { MatRippleModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MaskInputDirective } from '../../shared/pipes/mask-input.directive';

@Component({
  selector: 'app-outlet-onboarding',
  templateUrl: './outlet-onboarding.component.html',
  styleUrl: './outlet-onboarding.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LegalLinkComponent,
    RouterLink,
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

export class OutletOnboardingComponent implements OnInit, OnDestroy {
  activeStep: number = 1;

  isTermsAccepted = false;

  steps = [
    { id: 1, title: 'Owner Details', subtitle: 'Personal information', icon: 'bi bi-person', status: 'active' },
    { id: 2, title: 'Hostel Details', subtitle: 'Basic hostel info', icon: 'bi bi-building', status: 'pending' },
    { id: 3, title: 'License & Property', subtitle: 'Legal certifications', icon: 'bi bi-file-earmark-check', status: 'pending' }
  ];

  ownerForm!: FormGroup;
  hostelForm!: FormGroup;
  licenseForm!: FormGroup;

  saving = false;
  /** Opened from the login page by a hostel owner who has no account yet. */
  selfSignup = false;
  /** The application was sent: show what happens next. */
  submitted = false;
  isEmailVerified = false;
  /** Mongo record id of the loaded onboarding (zestecore /onboarding/update looks up by id). */
  private onboardingRecordId: string | null = null;
  verifyingEmail = false;
  hostelPhotos: PhotoUpload[] = [];
  fssaiDocument: File | null = null;

  // Edit Mode Properties
  isEditMode = false;
  isViewOnly = false;
  isHostelDetailsMode = false;
  onboardingId: string | null = null;
  isLoadingData = false;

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
    public validationPatterns: ValidationPatternsService,
    public errorMessages: ErrorMessagesService,
    private loginService: LoginService,
    private breadcrumbService: BreadcrumbService,
    private signupService: SignupService,
    private cdr: ChangeDetectorRef

  ) { }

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
        if (this.activeStep === 1 && !this.isEmailVerified && !this.isRestrictedEdit && !this.isViewOnly) {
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
          this.updateBreadcrumbs();
          this.snackBar.open(`Please complete ${this.steps[i - 1].title} first.`, 'Close', { duration: 3000 });
          this.cdr.markForCheck();
          return;
        }
      }
    }

    // Allow going to previous steps always, or future steps if valid
    this.activeStep = stepId;
    this.updateStepStatus();
    this.updateBreadcrumbs();
    this.cdr.markForCheck();
  }

  isStepValid(stepId: number): boolean {
    if (this.isRestrictedEdit || this.isViewOnly) return true;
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
    const send$ = this.selfSignup
      ? this.signupService.sendOtp(email)
      : this.clientOnboardingService.sendOtp(email, 'EMAIL_VERIFY');
    send$.subscribe({
      next: (res) => {
        this.verifyingEmail = false;
        if (res.success) {
          const dialogRef = this.dialog.open(OtpDialogComponent, {
            width: '500px',
            maxWidth: '98vw',
            disableClose: true,
            data: { email: email, purpose: 'EMAIL_VERIFY', selfSignup: this.selfSignup }
          });

          dialogRef.afterClosed().subscribe(result => {
            if (result?.verified) {
              this.isEmailVerified = true;
              this.ownerForm.get('email')?.disable({ emitEvent: false });
              this.snackBar.open(result.message || 'Email verified successfully!', 'Close', { duration: 3000 });
            } else if (result === 'edit') {
              const emailInput = document.querySelector('input[formControlName="email"]') as HTMLElement;
              emailInput?.focus();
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
        this.updateBreadcrumbs();
        this.cdr.markForCheck();
      } else {
        // On last step
        if (this.isViewOnly) {
          this.router.navigate([this.backRoute]);
        } else {
          // On last step - submit the form
          this.submitOnboarding();
        }
      }
    } else {
      // Mark all fields as touched to show validation errors
      this.markCurrentFormAsTouched();
      let errorMsg = this.errorMessages.REQUIRED.DEFAULT + ' Please check all required fields.';
      
      if (this.activeStep === 1 && !this.isEmailVerified && !this.isRestrictedEdit && !this.isViewOnly) {
        errorMsg = 'Please verify your email address first.';
      }
      
      this.snackBar.open(errorMsg, 'Close', { duration: 3000 });
      this.cdr.markForCheck();
    }
  }

  /**
   * Mark all fields in the current step's form as touched
   * This triggers validation error display
   */
  private markCurrentFormAsTouched(): void {
    let currentForm: FormGroup | null = null;

    switch (this.activeStep) {
      case 1:
        currentForm = this.ownerForm;
        break;
      case 2:
        currentForm = this.hostelForm;
        break;
      case 3:
        currentForm = this.licenseForm;
        break;
    }

    if (currentForm) {
      Object.keys(currentForm.controls).forEach(key => {
        currentForm!.get(key)?.markAsTouched();
      });
    }
  }

  /**
   * Get error message for a form control
   */
  getErrorMessage(form: FormGroup, controlName: string): string {
    const control = form.get(controlName);
    if (control && control.errors && control.touched) {
      const errorKey = Object.keys(control.errors)[0];
      return this.errorMessages.getErrorMessage(controlName, errorKey, control.errors[errorKey]);
    }
    return '';
  }

  prevStep() {
    if (this.activeStep > 1) {
      this.activeStep--;
      this.updateStepStatus();
      this.updateBreadcrumbs();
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
   * Update breadcrumbs to show current module and step
   */
  private updateBreadcrumbs(): void {
    if (this.selfSignup) return;
    const currentStepTitle = this.steps.find(s => s.id === this.activeStep)?.title || '';
    const from = this.route.snapshot.queryParams['from'];
    const fromBranches = from === 'branches' || from === 'branches-management';
    // Opened from the Outlets list (CEO) also uses the "hostel edit" mode, but its parent is Outlets.
    const fromHostelDetails = this.isHostelDetailsMode && from !== 'list';

    const [parentLabel, parentUrl] = fromBranches ? ['Branches Management', '/core/branches-management']
      : fromHostelDetails ? ['Hostel Details', '/core/hostel-details']
      : ['Outlets', '/core/outlet-getAll'];

    // Parent screen, then the current step; a middle "Update Onboarding" crumb is just this same page.
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: parentLabel, url: parentUrl },
      { label: currentStepTitle, url: this.router.url }
    ]);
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

  ngOnInit(): void {
    this.initForms();
    this.selfSignup = !!this.route.snapshot.data?.['selfSignup'];

    // Check for Edit Mode / View Mode
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe(params => {
      this.onboardingId = params['id'];
      const mode = params['mode'];
      if (this.onboardingId) {
        if (mode === 'view') {
          this.isViewOnly = true;
          this.isEditMode = false;
          this.isHostelDetailsMode = false;
        } else if (mode === 'hostel_edit') {
          // Super Admin editing from hostel-details card → Cancel goes back to hostel-details
          this.isHostelDetailsMode = true;
          this.isEditMode = true;
          this.isViewOnly = false;
        } else if (mode === 'ceo_edit') {
          // CEO editing from hostel-details card (all fields editable)
          this.isHostelDetailsMode = true;
          this.isEditMode = true;
          this.isViewOnly = false;
        } else {
          this.isEditMode = true;
          this.isViewOnly = false;
          this.isHostelDetailsMode = false;
        }
        this.loadOnboardingData(this.onboardingId);
      } else if (!this.selfSignup) {
        this.loadDraft();
      }
      this.updateBreadcrumbs();
      this.cdr.markForCheck();
    });

    this.checkRoleRestrictions();
  }

  get isCeo(): boolean {
    return this.loginService.hasAnyRole(['CEO']);
  }

  get isSuperAdmin(): boolean {
    return this.loginService.hasAnyRole(['SUPER_ADMIN']);
  }

  /**
   * Editing an existing hostel as SUPER_ADMIN: core data is locked. The CEO is not restricted.
   * Only applies in edit mode; creating a hostel/branch always goes through the full flow and OTP.
   */
  get isRestrictedEdit(): boolean {
    return this.isEditMode && this.isSuperAdmin;
  }

    get backRoute(): string {
    if (this.selfSignup) return '/auth/login';
    const fromParam = this.route.snapshot.queryParams['from'];
    if (fromParam === 'branches' || fromParam === 'branches-management') {
      return '/core/branches-management';
    }
    if (fromParam === 'list' || fromParam === 'outlets') {
      return '/core/outlet-getAll';
    }
    if (fromParam === 'hostel-details') {
      return '/core/hostel-details';
    }
    return this.isHostelDetailsMode ? '/core/hostel-details' : '/core/outlet-getAll';
  }

  private checkRoleRestrictions(): void {
    if (this.isRestrictedEdit) {
      this.ownerForm.disable({ emitEvent: false });
      this.hostelForm.disable({ emitEvent: false });
      this.licenseForm.disable({ emitEvent: false });

      // Re-enable FSSAI section for Super Admin and CEO (hostel details mode)
      this.licenseForm.get('hasFoodLicense')?.enable({ emitEvent: false });
      this.licenseForm.get('fssaiNumber')?.enable({ emitEvent: false });
      this.licenseForm.get('fssaiDocument')?.enable({ emitEvent: false });
      this.enableBranchToggle();
    }
  }

  /** The owner can turn branches on from their own hostel details (a branch record keeps it locked). */
  private enableBranchToggle(): void {
  }

  private disableAllForms(): void {
    this.ownerForm.disable({ emitEvent: false });
    this.hostelForm.disable({ emitEvent: false });
    this.licenseForm.disable({ emitEvent: false });
  }

  private applyRestrictions(): void {
    if (this.isViewOnly) {
      this.disableAllForms();
    } else if (this.isRestrictedEdit) {
      this.ownerForm.disable({ emitEvent: false });
      this.hostelForm.disable({ emitEvent: false });
      this.licenseForm.disable({ emitEvent: false });

      // Re-enable FSSAI section for Super Admin and CEO (hostel details mode)
      this.licenseForm.get('hasFoodLicense')?.enable({ emitEvent: false });
      this.licenseForm.get('fssaiNumber')?.enable({ emitEvent: false });
      this.licenseForm.get('fssaiDocument')?.enable({ emitEvent: false });
      this.enableBranchToggle();
    }
  }


  private loadOnboardingData(id: string): void {
    this.isLoadingData = true;
    this.clientOnboardingService.inquiryOnboarding({ id }).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.patchOnboardingData(res.data);
          this.isEmailVerified = true;
          this.applyRestrictions();
          this.isLoadingData = false;
          this.cdr.markForCheck();
        } else {
          this.fetchByClientIdFallback(id);
        }
      },
      error: () => {
        this.fetchByClientIdFallback(id);
      }
    });
  }

  private fetchByClientIdFallback(id: string): void {
    this.clientOnboardingService.inquiryOnboardingByClientId(id).subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.patchOnboardingData(res.data);
          this.isEmailVerified = true;
          this.applyRestrictions();
        } else {
          this.snackBar.open(res.message || 'Error loading onboarding details.', 'Close', { duration: 3000 });
        }
        this.isLoadingData = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isLoadingData = false;
        this.snackBar.open(err.message || 'Error loading onboarding details.', 'Close', { duration: 3000 });
        this.cdr.markForCheck();
      }
    });
  }

  private patchOnboardingData(data: any): void {
    // The update API needs the record id; the route param may be a clientId (fallback lookup).
    this.onboardingRecordId = data?.id || null;
    // Owner Form
    this.ownerForm.patchValue({
      fullName: data.ownerFullName,
      email: data.ownerEmail,
      phone: data.ownerPhone
    });

    // Hostel Form
    this.hostelForm.patchValue({
      hostelName: data.hostelName,
      hostelType: data.hostelType,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
      // a branch record never has branches of its own
    });
    if (data.childClientId) {
    }

    // License Form
    this.licenseForm.patchValue({
      propertyType: data.propertyOwnership,
      hasFoodLicense: !!data.foodLicenseFssai,
      fssaiNumber: data.foodLicenseFssai,
      termsAccepted: data.termsAndConditionsAccepted
    });
    
    // Sync local checkbox property
    this.isTermsAccepted = !!data.termsAndConditionsAccepted;

    // Photos
    if (data.hostelPhotos && data.hostelPhotos.length > 0) {
      this.hostelPhotos = data.hostelPhotos.map((key: string) => ({
        file: null as any,
        key,
        preview: /^(https?:|data:)/.test(key) ? key : ''
      }));
      this.hostelPhotos.filter(p => !p.preview).forEach(p => this.loadSavedPhoto(p));
    }
  }

  private initForms(): void {
    // Owner Form - Using common validation patterns
    this.ownerForm = this.fb.group({
      fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.FULL_NAME)]],
      email: ['', [Validators.required, Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]],
      phone: ['', [Validators.required, Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],
      alternatePhone: ['', [Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]]
    });

    // Hostel Form - Using common validation patterns
    this.hostelForm = this.fb.group({
      hostelName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.BUSINESS_NAME)]],
      hostelType: ['', Validators.required],
      addressLine1: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
      addressLine2: ['', [Validators.maxLength(200)]],
      landmark: ['', [Validators.maxLength(100)]],
      city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
      state: ['', Validators.required],
      pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]],
      googleMapsLink: ['', [Validators.pattern(this.validationPatterns.URL.GOOGLE_MAPS)]],
      contactEmail: ['', [Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]]
    });

    // Reset verification if email changes
    this.ownerForm.get('email')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
      if (this.isEmailVerified && !this.isLoadingData) {
        this.isEmailVerified = false;
      }
    });

    // License Form - Using common validation patterns
    this.licenseForm = this.fb.group({
      propertyType: ['', Validators.required],
      hasFoodLicense: [false],
      fssaiNumber: [''],
      fssaiDocument: [''],
      termsAccepted: [false, Validators.requiredTrue],
      /** The acknowledgement version accepted just now; sent with the request. */
      acknowledgementVersion: [null as number | null]
    });

    // Enable/disable FSSAI fields based on toggle
    this.licenseForm.get('hasFoodLicense')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(hasFoodLicense => {
        const fssaiNumberControl = this.licenseForm.get('fssaiNumber');
        if (hasFoodLicense) {
          fssaiNumberControl?.setValidators([Validators.required, Validators.minLength(14), Validators.maxLength(14), Validators.pattern(this.validationPatterns.LICENSE.FSSAI)]);
        } else {
          fssaiNumberControl?.clearValidators();
          fssaiNumberControl?.setValue('');
          this.fssaiDocument = null;
        }
        fssaiNumberControl?.updateValueAndValidity();
      });
  }

  // Photo Upload Methods
  onPhotosSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      const remainingSlots = 5 - this.hostelPhotos.length;
      const filesToAdd = Array.from(input.files).slice(0, remainingSlots);

      filesToAdd.forEach(file => {
        if (file.type.startsWith('image/')) {
          const reader = new FileReader();
          reader.onload = (e: ProgressEvent<FileReader>) => {
            this.hostelPhotos.push({
              file: file,
              preview: e.target?.result as string
            });
            this.cdr.markForCheck();
          };
          reader.readAsDataURL(file);
        }
      });
    }
    input.value = '';
  }

  /** Saved photos are stored as server file keys, not URLs: download each one to show it. */
  private loadSavedPhoto(photo: PhotoUpload): void {
    this.fileService.downloadFile(photo.key!).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        const content = res?.success && res.data?.content;
        if (content) {
          const ext = (photo.key!.split('.').pop() || 'jpeg').toLowerCase().replace('jpg', 'jpeg');
          photo.preview = `data:image/${ext};base64,${content}`;
          this.cdr.markForCheck();
        }
      },
      error: () => { /* leave the tile blank; the key is still kept for saving */ }
    });
  }

  removePhoto(index: number): void {
    this.hostelPhotos.splice(index, 1);
  }

  // FSSAI Document Upload
  onFssaiDocSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.fssaiDocument = input.files[0];
      this.licenseForm.patchValue({ fssaiDocument: this.fssaiDocument.name });
    }
    this.cdr.markForCheck();
  }

  /**
   * Handle the Terms & Conditions checkbox interaction
   * Opens the acknowledgement dialog before checking the box
   */
  onTermsClick(event?: Event): void {
    if (this.isRestrictedEdit || this.isViewOnly) return;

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
      panelClass: 'acknowledgement-dialog-panel',
      data: { selfSignup: this.selfSignup }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (typeof result === 'number') {
        this.licenseForm.get('acknowledgementVersion')?.setValue(result);
        // Toggle both local state and form control for maximum reliability
        // We use a small delay to ensure the dialog overlay is fully detached.
        setTimeout(() => {
          this.isTermsAccepted = true;
          control.setValue(true);
          control.markAsDirty();
          control.markAsTouched();
          this.cdr.markForCheck();
          this.cdr.detectChanges();
        }, 50);
      } else {
        // Uncheck on cancel
        this.isTermsAccepted = false;
        this.licenseForm.get('acknowledgementVersion')?.setValue(null);
        control.setValue(false);
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      }
    });
  }


  // Form Validation
  canSubmit(): boolean {
    if (this.isRestrictedEdit) return true;
    return this.ownerForm.valid &&
      this.isEmailVerified &&
      this.hostelForm.valid &&
      this.licenseForm.valid;
  }

  // Save Draft
  saveDraft(): void {
    this.saving = true;
    const draftData = this.collectFormData();
    draftData.status = 'Draft';

    this.hostelService.saveDraft(draftData).subscribe({
      next: () => {
        this.snackBar.open('Draft saved successfully!', 'Close', {
          duration: 3000,
          panelClass: ['success-snackbar']
        });
        this.saving = false;
        this.cdr.markForCheck();
      },
      error: (error: any) => {
        this.snackBar.open('Failed to save draft. Please try again.', 'Close', {
          duration: 3000,
          panelClass: ['error-snackbar']
        });
        this.saving = false;
        this.cdr.markForCheck();
      }
    });
  }

  // Load Draft
  loadDraft(): void {
    this.hostelService.getDraft().subscribe({
      next: (draft: any) => {
        if (draft) {
          this.populateForms(draft);
        }
        this.cdr.markForCheck();
      },
      error: () => {
        // No draft found, continue with empty form
      }
    });
  }

  private populateForms(data: any): void {
    if (data.ownerDetails) {
      this.ownerForm.patchValue(data.ownerDetails);
    }
    if (data.hostelDetails) {
      this.hostelForm.patchValue(data.hostelDetails);
    }
    if (data.licenseDetails) {
      this.licenseForm.patchValue(data.licenseDetails);
    }
  }

  /**
   * Submit Onboarding to API
   * Uses ClientOnboardingService to submit the hostel registration
   */
  submitOnboarding(): void {
    if (this.saving) return; // Prevent double execution if button clicked multiple times

    if (!this.canSubmit()) {
      this.snackBar.open('Please fill all required fields', 'Close', {
        duration: 3000,
        panelClass: ['error-snackbar']
      });
      return;
    }

    // zestecore requires a verified EMAIL_VERIFY OTP for every create (including SUPER_ADMIN
    // creating a branch). In edit mode the email is immutable and was verified at creation.
    if (!this.isEditMode && !this.isEmailVerified) {
      this.snackBar.open('Please verify your email address before submitting.', 'Close', {
        duration: 4000,
        panelClass: ['warning-snackbar']
      });
      this.activeStep = 1;
      this.updateStepStatus();
      return;
    }

    if (this.selfSignup) {
      this.sendApplication();
      return;
    }

    this.saving = true;
    this.snackBar.open('Uploading documents and submitting...', 'Close', { duration: 2000 });

    const photoFiles = this.hostelPhotos.filter(p => !!p.file).map(p => p.file);
    const existingPhotoUrls = this.hostelPhotos.filter(p => !p.file).map(p => p.key || p.preview);

    const photoUpload$ = photoFiles.length > 0
      ? this.fileService.uploadFiles(photoFiles).pipe(
          map((res: any) => (res?.success && res.data?.length > 0 ? res.data as string[] : [])),
          catchError(() => {
            // A file name is not a stored file: save the rest and say the new photos were not added.
            this.snackBar.open('Photos could not be uploaded; the rest was saved. Try adding them again.', 'Close', { duration: 5000 });
            return of([] as string[]);
          })
        )
      : of([]);

    const fssaiUpload$ = (this.fssaiDocument && this.licenseForm.get('hasFoodLicense')?.value)
      ? this.fileService.uploadFiles([this.fssaiDocument]).pipe(
          map((res: any) => (res?.success && res.data?.length > 0 ? res.data[0] as string : '')),
          catchError(() => {
            console.warn('FSSAI document upload failed');
            return of('');
          })
        )
      : of('');

    forkJoin({
      photos: photoUpload$,
      fssaiDoc: fssaiUpload$
    }).pipe(
      takeUntil(this.destroy$)
    ).subscribe(({ photos, fssaiDoc }) => {
      // Combine existing URLs and new uploaded filenames
      const allPhotoUrls = [...existingPhotoUrls, ...photos];

      // Build the request object with uploaded filenames
      const onboardingRequest = this.clientOnboardingService.buildOnboardingRequest(
        this.ownerForm.getRawValue(),
        this.hostelForm.getRawValue(),
        this.licenseForm.getRawValue(),
        allPhotoUrls
      );

      // Submit or Update to API
      const request$ = this.isEditMode
        ? this.clientOnboardingService.updateOnboarding({
            // zestecore looks the record up by `id` and applies only these fields (ClientOnboardingServiceImpl.update).
            requestObject: {
              id: this.onboardingRecordId || this.onboardingId!,
              hostelName: this.hostelForm.get('hostelName')?.value,
              city: this.hostelForm.get('city')?.value,
              state: this.hostelForm.get('state')?.value,
              pincode: this.hostelForm.get('pincode')?.value,
              ownerFullName: this.ownerForm.get('fullName')?.value,
              ownerPhone: this.ownerForm.get('phone')?.value,
              addressLine1: this.hostelForm.get('addressLine1')?.value,
              hostelType: this.hostelForm.get('hostelType')?.value,
              propertyOwnership: this.licenseForm.get('propertyType')?.value,
              foodLicenseFssai: this.licenseForm.get('hasFoodLicense')?.value ? this.licenseForm.get('fssaiNumber')?.value : '',
              hostelPhotos: allPhotoUrls.filter(k => !!k && !/^data:/.test(k)),
              acknowledgementVersion: this.licenseForm.get('acknowledgementVersion')?.value ?? undefined
            }
          })
        : this.clientOnboardingService.submitOnboarding(onboardingRequest);

      request$
        .pipe(
          take(1),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: (response: any) => {
            this.saving = false;
            if (response.success) {
              window.dispatchEvent(new Event('branchConfigChanged'));
              const successMsg = this.isEditMode ? 'Hostel updated successfully!' : this.errorMessages.SUCCESS.SUBMIT;
              this.snackBar.open(successMsg, 'Close', {
                duration: 3000,
                panelClass: ['success-snackbar']
              });
              this.router.navigate([this.backRoute]);
            } else {
              this.snackBar.open(response.message || 'Operation failed.', 'Close', {
                duration: 3000,
                panelClass: ['error-snackbar']
              });
            }
            this.cdr.markForCheck();
          },
          error: (error: Error) => {
            this.saving = false;
            this.snackBar.open(error.message || 'Failed to process. Please try again.', 'Close', {
              duration: 4000,
              panelClass: ['error-snackbar']
            });
            this.cdr.markForCheck();
          }
        });
    });
  }

  /** No files and no account yet: the hostel is created when the platform admin approves. */
  private sendApplication(): void {
    this.saving = true;
    const { requestObject } = this.clientOnboardingService.buildOnboardingRequest(
      this.ownerForm.getRawValue(), this.hostelForm.getRawValue(), this.licenseForm.getRawValue(), []);
    this.signupService.apply(requestObject).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        this.saving = false;
        this.submitted = !!res.success;
        this.cdr.markForCheck();
      },
      error: () => {
        // the interceptor shows the reason
        this.saving = false;
        this.cdr.markForCheck();
      }
    });
  }

  private collectFormData(): any {
    return {
      ownerDetails: this.ownerForm.value,
      hostelDetails: this.hostelForm.value,
      licenseDetails: {
        propertyType: this.licenseForm.get('propertyType')?.value,
        hasFoodLicense: this.licenseForm.get('hasFoodLicense')?.value,
        fssaiNumber: this.licenseForm.get('fssaiNumber')?.value
      },
      termsAccepted: this.licenseForm.get('termsAccepted')?.value,
      status: 'Draft'
    };
  }

  private showSuccessDialog(): void {
    // You can create a custom dialog or use snackbar
    this.snackBar.open(
      '🎉 Hostel submitted successfully! We will review and get back to you within 24-48 hours.',
      'Close',
      {
        duration: 5000,
        panelClass: ['success-snackbar']
      }
    );
    this.router.navigate(['/dashboard']);
  }

}