import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRippleModule } from '@angular/material/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { BranchOnboardingRequest } from '../../common-library/models/branch.models';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { OtpDialogComponent } from '../outlet-onboarding/otp-dialog/otp-dialog.component';

interface PhotoUpload {
    file: File;
    preview: string;
}

@Component({
    selector: 'app-branch-onboarding',
    templateUrl: './branch-onboarding.component.html',
    styleUrls: ['./branch-onboarding.component.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MatCardModule,
        MatButtonModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatIconModule,
        MatProgressSpinnerModule,
        MatRippleModule,
        MatDialogModule
    ]
})
export class BranchOnboardingComponent implements OnInit, OnDestroy {

    activeStep = 1;

    steps = [
        { id: 1, title: 'Branch Details', subtitle: 'Name & type', icon: 'bi bi-building-fill', status: 'active' },
        { id: 2, title: 'Location', subtitle: 'Address details', icon: 'bi bi-geo-alt-fill', status: 'pending' },
        { id: 3, title: 'Manager', subtitle: 'Optional manager info', icon: 'bi bi-person-badge-fill', status: 'pending' }
    ];

    branchDetailsForm!: FormGroup;
    locationForm!: FormGroup;
    managerForm!: FormGroup;

    saving = false;
    isEmailVerified = false;
    verifyingEmail = false;
    parentClientId: string | null = null;
    branchPhotos: PhotoUpload[] = [];

    private destroy$ = new Subject<void>();

    indianStates = [
        'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
        'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
        'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
        'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
        'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
        'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh'
    ];

    constructor(
        private fb: FormBuilder,
        private branchService: BranchService,
        private preferenceService: PreferenceService,
        private clientOnboardingService: ClientOnboardingService,
        private dialog: MatDialog,
        private snackBar: MatSnackBar,
        public router: Router,
        public validationPatterns: ValidationPatternsService,
        public errorMessages: ErrorMessagesService,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        this.parentClientId = this.preferenceService.getClientId();

        if (!this.parentClientId) {
            this.snackBar.open('Client ID not found. Please login again.', 'Close', { duration: 3000 });
            this.router.navigate(['/auth/login']);
            return;
        }

        if (!this.preferenceService.isParentAccount()) {
            this.snackBar.open('You do not have permission to add branches.', 'Close', { duration: 3000 });
            this.router.navigate(['/core/dashboard']);
            return;
        }

        this.initForms();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initForms(): void {
        this.branchDetailsForm = this.fb.group({
            hostelName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100),
                Validators.pattern(this.validationPatterns.NAME.BUSINESS_NAME)]],
            hostelType: ['', Validators.required],
            contactEmail: ['', [Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]]
        });

        // Reset verification whenever the email value changes
        this.branchDetailsForm.get('contactEmail')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
                if (this.isEmailVerified) {
                    this.isEmailVerified = false;
                    this.branchDetailsForm.get('contactEmail')?.enable({ emitEvent: false });
                }
            });

        this.locationForm = this.fb.group({
            addressLine1: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
            addressLine2: ['', [Validators.maxLength(200)]],
            landmark: ['', [Validators.maxLength(100)]],
            city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50),
                Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
            state: ['', Validators.required],
            pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]],
            googleMapsLink: ['', [Validators.pattern(this.validationPatterns.URL.GOOGLE_MAPS)]]
        });

        this.managerForm = this.fb.group({
            managerName: ['', [Validators.minLength(3), Validators.maxLength(100),
                Validators.pattern(this.validationPatterns.NAME.FULL_NAME)]],
            managerPhone: ['', [Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],
            managerEmail: ['', [Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]]
        });
    }

    verifyEmail(): void {
        const email = this.branchDetailsForm.get('contactEmail')?.value;
        if (this.branchDetailsForm.get('contactEmail')?.invalid || !email) {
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
                        data: { email, purpose: 'EMAIL_VERIFY' }
                    });

                    dialogRef.afterClosed().subscribe(result => {
                        if (result?.verified) {
                            this.isEmailVerified = true;
                            this.branchDetailsForm.get('contactEmail')?.disable({ emitEvent: false });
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

    setStep(stepId: number): void {
        if (stepId < this.activeStep || this.isStepValid(stepId - 1)) {
            this.activeStep = stepId;
            this.updateStepStatus();
        }
    }

    isStepValid(stepId: number): boolean {
        if (stepId === 1) return this.branchDetailsForm?.valid ?? false;
        if (stepId === 2) return this.locationForm?.valid ?? false;
        if (stepId === 3) return this.managerForm?.valid ?? false;
        return true;
    }

    nextStep(): void {
        if (this.isStepValid(this.activeStep)) {
            if (this.activeStep < this.steps.length) {
                this.steps[this.activeStep - 1].status = 'completed';
                this.activeStep++;
                this.steps[this.activeStep - 1].status = 'active';
            } else {
                this.submitBranch();
            }
        } else {
            this.markCurrentFormAsTouched();
            this.snackBar.open('Please fill all required fields.', 'Close', { duration: 3000 });
        }
    }

    prevStep(): void {
        if (this.activeStep > 1) {
            this.activeStep--;
            this.updateStepStatus();
        }
    }

    updateStepStatus(): void {
        this.steps.forEach(step => {
            if (step.id < this.activeStep) step.status = 'completed';
            else if (step.id === this.activeStep) step.status = 'active';
            else step.status = 'pending';
        });
    }

    private markCurrentFormAsTouched(): void {
        let currentForm: FormGroup | null = null;
        if (this.activeStep === 1) currentForm = this.branchDetailsForm;
        else if (this.activeStep === 2) currentForm = this.locationForm;
        else if (this.activeStep === 3) currentForm = this.managerForm;

        if (currentForm) {
            Object.keys(currentForm.controls).forEach(key => {
                currentForm!.get(key)?.markAsTouched();
            });
        }
    }

    onPhotosSelect(event: Event): void {
        const input = event.target as HTMLInputElement;
        if (input.files) {
            const remainingSlots = 5 - this.branchPhotos.length;
            const filesToAdd = Array.from(input.files).slice(0, remainingSlots);
            filesToAdd.forEach(file => {
                if (file.type.startsWith('image/')) {
                    const reader = new FileReader();
                    reader.onload = (e: ProgressEvent<FileReader>) => {
                        this.branchPhotos.push({ file, preview: e.target?.result as string });
                        this.cdr.markForCheck();
                    };
                    reader.readAsDataURL(file);
                }
            });
        }
        input.value = '';
    }

    removePhoto(index: number): void {
        this.branchPhotos.splice(index, 1);
    }

    submitBranch(): void {
        if (!this.parentClientId) {
            this.snackBar.open('Parent client ID not found', 'Close', { duration: 3000 });
            return;
        }

        this.saving = true;
        this.cdr.markForCheck();

        const b = this.branchDetailsForm.getRawValue();
        const l = this.locationForm.value;
        const m = this.managerForm.value;

        const request: BranchOnboardingRequest = {
            requestObject: {
                parentClientId: this.parentClientId,
                hostelName: b.hostelName,
                hostelType: b.hostelType,
                addressLine1: l.addressLine1,
                addressLine2: l.addressLine2 || undefined,
                landmark: l.landmark || undefined,
                city: l.city,
                state: l.state,
                pincode: l.pincode,
                contactEmail: b.contactEmail || undefined,
                googleMapsLink: l.googleMapsLink || undefined,
                managerName: m.managerName || undefined,
                managerPhone: m.managerPhone || undefined,
                managerEmail: m.managerEmail || undefined
            }
        };

        this.branchService.submitBranchOnboarding(request)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (response) => {
                    this.saving = false;
                    if (response.success) {
                        this.snackBar.open('Branch added successfully!', 'Close', {
                            duration: 3000,
                            panelClass: ['success-snackbar']
                        });
                        this.router.navigate(['/core/branches-management']);
                    } else {
                        this.snackBar.open(response.message || 'Failed to add branch', 'Close', {
                            duration: 3000,
                            panelClass: ['error-snackbar']
                        });
                    }
                    this.cdr.markForCheck();
                },
                error: (error) => {
                    this.saving = false;
                    this.snackBar.open(error.message || 'Failed to add branch. Please try again.', 'Close', {
                        duration: 4000,
                        panelClass: ['error-snackbar']
                    });
                    this.cdr.markForCheck();
                }
            });
    }
}
