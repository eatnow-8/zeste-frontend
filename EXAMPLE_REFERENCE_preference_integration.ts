/**
 * EXAMPLE: How to integrate preference dropdown in your screens
 * 
 * This is a REFERENCE EXAMPLE - Copy this pattern to your actual components
 * 
 * Location: Copy to your feature component files
 * Purpose: Shows how to add preference dropdown and send values in API calls
 */

import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { PreferenceDropdownComponent } from '@app/common-library/preference-dropdown/preference-dropdown.component';
import { PreferenceService, PreferenceType } from '@app/common-library/services/preference.service';
import { MatSnackBar } from '@angular/material/snack-bar';

// Example: Inventory management with preference filtering
@Component({
    selector: 'app-example-with-preference',
    template: `
    <div class="screen-container">
      <!-- Header Section -->
      <div class="header-section">
        <h2>Your Screen Title</h2>
        
        <!-- Preference Dropdown (only shown to parent accounts) -->
        <app-preference-dropdown 
          (preferenceChange)="onPreferenceChange($event)"
          *ngIf="shouldShowPreferenceDropdown()">
        </app-preference-dropdown>
      </div>

      <!-- Content Section -->
      <div class="content-section">
        <!-- Your content here -->
        <div *ngFor="let item of data">
          {{ item.name }}
        </div>
      </div>
    </div>
  `,
    standalone: true,
    imports: [
        CommonModule,
        PreferenceDropdownComponent // Import the preference dropdown
    ]
})
export class ExampleWithPreferenceComponent implements OnInit, OnDestroy {

    data: any[] = [];
    loading = false;
    currentPreference: PreferenceType = PreferenceType.YOURS;

    private destroy$ = new Subject<void>();

    constructor(
        private preferenceService: PreferenceService,
        private snackBar: MatSnackBar
        // Add your API service here
    ) { }

    ngOnInit(): void {
        // Get initial preference
        this.currentPreference = this.preferenceService.getPreferenceValue();

        // Load initial data
        this.loadData();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    /**
     * Called when user changes preference in dropdown
     */
    onPreferenceChange(preference: PreferenceType): void {
        this.currentPreference = preference;
        this.snackBar.open(
            `Switched to ${preference === PreferenceType.ALL ? 'All Branches' : 'Your Branch'}`,
            'Close',
            { duration: 2000 }
        );

        // Reload data with new preference
        this.loadData();
    }

    /**
     * Load data from API with current preference
     */
    loadData(): void {
        this.loading = true;

        // Example API call structure
        const requestBody = {
            requestObject: {
                preference: this.currentPreference, // Send 'ALL' or 'YOURS'
                page: 0,
                size: 10
                // Add other parameters as needed
            }
        };

        // Replace with your actual API service call
        // this.yourApiService.getData(requestBody)
        //   .pipe(takeUntil(this.destroy$))
        //   .subscribe({
        //     next: (response) => {
        //       this.loading = false;
        //       if (response.success) {
        //         this.data = response.data;
        //       }
        //     },
        //     error: (error) => {
        //       this.loading = false;
        //       this.snackBar.open('Failed to load data', 'Close', { duration: 3000 });
        //     }
        //   });
    }

    /**
     * Check if user should see preference dropdown
     */
    shouldShowPreferenceDropdown(): boolean {
        return this.preferenceService.shouldShowDropdown();
    }

    /**
     * Check if user is a parent account
     */
    isParentAccount(): boolean {
        return this.preferenceService.isParentAccount();
    }
}

/*
 * USAGE INSTRUCTIONS:
 * 
 * 1. Copy this component pattern to your feature module
 * 
 * 2. Update imports to match your module structure:
 *    import { PreferenceDropdownComponent } from '@app/common-library/preference-dropdown/preference-dropdown.component';
 *    import { PreferenceService, PreferenceType } from '@app/common-library/services/preference.service';
 * 
 * 3. Add PreferenceDropdownComponent to your component's imports array
 * 
 * 4. Use the preference value in your API calls:
 *    const preference = this.preferenceService.getPreferenceValue();
 * 
 * 5. Handle preference changes with onPreferenceChange() method
 * 
 * 6. The dropdown automatically shows/hides based on user role
 */
