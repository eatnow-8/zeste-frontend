import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BranchService } from '../../common-library/services/branch.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ValidationPatternsService } from '../../common-library/services/validation-patterns.service';
import { ErrorMessagesService } from '../../common-library/services/error-messages.service';
import { BranchOnboardingRequest } from '../../common-library/models/branch.models';

/**
 * Branch Onboarding Component
 * Shown to parent account holders to add child/branch hostels
 */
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
        MatProgressSpinnerModule
    ]
})
export class BranchOnboardingComponent implements OnInit, OnDestroy {

    branchForm!: FormGroup;
    saving = false;
    parentClientId: string | null = null;

    private destroy$ = new Subject<void>();

    indianStates = [
        'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
        'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
        'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
        'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
        'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
        'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh'
    ];

    hostelTypes = [
        { value: 'BOYS', label: 'Boys Hostel' },
        { value: 'GIRLS', label: 'Girls Hostel' },
        { value: 'CO_ED', label: 'Co-Ed Hostel' }
    ];

    constructor(
        private fb: FormBuilder,
        private branchService: BranchService,
        private preferenceService: PreferenceService,
        private snackBar: MatSnackBar,
        private router: Router,
        public validationPatterns: ValidationPatternsService,
        public errorMessages: ErrorMessagesService,
        private cdr: ChangeDetectorRef
    ) { }

    ngOnInit(): void {
        // Get parent client ID
        this.parentClientId = this.preferenceService.getClientId();

        if (!this.parentClientId) {
            this.snackBar.open('Client ID not found. Please login again.', 'Close', { duration: 3000 });
            this.router.navigate(['/auth/login']);
            return;
        }

        // Check if user is a parent account
        if (!this.preferenceService.isParentAccount()) {
            this.snackBar.open('You do not have permission to add branches.', 'Close', { duration: 3000 });
            this.router.navigate(['/dashboard']);
            return;
        }

        this.initForm();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    /**
     * Initialize the branch onboarding form
     */
    private initForm(): void {
        this.branchForm = this.fb.group({
            hostelName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.BUSINESS_NAME)]],
            hostelType: ['', Validators.required],
            addressLine1: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(200)]],
            addressLine2: ['', [Validators.maxLength(200)]],
            landmark: ['', [Validators.maxLength(100)]],
            city: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50), Validators.pattern(this.validationPatterns.NAME.SIMPLE_NAME)]],
            state: ['', Validators.required],
            pincode: ['', [Validators.required, Validators.pattern(this.validationPatterns.ADDRESS.PINCODE)]],
            contactEmail: ['', [Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]],
            googleMapsLink: ['', [Validators.pattern(this.validationPatterns.URL.GOOGLE_MAPS)]],
            managerName: ['', [Validators.minLength(3), Validators.maxLength(100), Validators.pattern(this.validationPatterns.NAME.FULL_NAME)]],
            managerPhone: ['', [Validators.pattern(this.validationPatterns.PHONE.INDIAN_MOBILE)]],
            managerEmail: ['', [Validators.email, Validators.pattern(this.validationPatterns.EMAIL.STANDARD)]]
        });
    }

    /**
     * Get error message for a form control
     */
    getErrorMessage(controlName: string): string {
        const control = this.branchForm.get(controlName);
        if (control && control.errors && control.touched) {
            const errorKey = Object.keys(control.errors)[0];
            return this.errorMessages.getErrorMessage(controlName, errorKey, control.errors[errorKey]);
        }
        return '';
    }

    /**
     * Submit branch onboarding
     */
    submitBranch(): void {
        if (this.branchForm.invalid) {
            Object.keys(this.branchForm.controls).forEach(key => {
                this.branchForm.get(key)?.markAsTouched();
            });
            this.snackBar.open('Please fill all required fields', 'Close', { duration: 3000 });
            return;
        }

        if (!this.parentClientId) {
            this.snackBar.open('Parent client ID not found', 'Close', { duration: 3000 });
            return;
        }

        this.saving = true;

        const formValue = this.branchForm.value;
        const request: BranchOnboardingRequest = {
            requestObject: {
                parentClientId: this.parentClientId,
                hostelName: formValue.hostelName,
                hostelType: formValue.hostelType,
                addressLine1: formValue.addressLine1,
                addressLine2: formValue.addressLine2,
                landmark: formValue.landmark,
                city: formValue.city,
                state: formValue.state,
                pincode: formValue.pincode,
                contactEmail: formValue.contactEmail,
                googleMapsLink: formValue.googleMapsLink,
                managerName: formValue.managerName,
                managerPhone: formValue.managerPhone,
                managerEmail: formValue.managerEmail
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
                        this.router.navigate(['/core/branches']);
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

    /**
     * Cancel and go back
     */
    cancel(): void {
        this.router.navigate(['/dashboard']);
    }

    /**
     * Skip adding branches for now
     */
    skipForNow(): void {
        this.router.navigate(['/dashboard']);
    }
}
