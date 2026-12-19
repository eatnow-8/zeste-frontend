import { Component, OnInit, Output, EventEmitter, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { Preference, PreferenceService, PreferenceType } from '../services/preference.service';

/**
 * Preference Dropdown Component
 * Reusable dropdown component for selecting between ALL and YOURS preferences
 * Only shown for SUPER_ADMIN users who are parent accounts
 */
@Component({
    selector: 'app-preference-dropdown',
    templateUrl: './preference-dropdown.component.html',
    styleUrls: ['./preference-dropdown.component.scss'],
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [MatIconModule, 
        CommonModule,
        FormsModule,
        MatFormFieldModule,
        MatSelectModule
    ]
})
export class PreferenceDropdownComponent implements OnInit {

    @Output() preferenceChange = new EventEmitter<Preference>();

    preferenceOptions = [
        { value: PreferenceType.ALL, label: 'All Branches' },
        { value: PreferenceType.YOURS, label: 'Your Branch' }
    ];

    selectedPreference: Preference = PreferenceType.YOURS;
    showDropdown: boolean = false;

    constructor(private preferenceService: PreferenceService) { }

    ngOnInit(): void {
        // Get initial configuration
        const config = this.preferenceService.getPreferenceConfig();
        this.showDropdown = config.showDropdown;
        this.selectedPreference = config.preferenceValue;
    }

    /**
     * Handle preference selection change
     */
    onPreferenceChange(): void {
        this.preferenceService.savePreference(this.selectedPreference);
        this.preferenceChange.emit(this.selectedPreference);
    }
}
