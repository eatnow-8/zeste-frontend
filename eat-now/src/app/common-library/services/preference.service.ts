import { Injectable } from '@angular/core';
import { TokenService } from './token.service';

/**
 * Preference types for parent-child hierarchy
 * ALL - Show data for all child hostels (parent view)
 * YOURS - Show data only for specific hostel (child view or single hostel)
 */
export enum PreferenceType {
    ALL = 'ALL',
    YOURS = 'YOURS'
}

/** ALL, YOURS, or `BRANCH:<childClientId>` to look at one branch only (read-only view for the owner). */
export type Preference = PreferenceType | `BRANCH:${string}`;

export const BRANCH_PREFIX = 'BRANCH:';

/** The branch id in a BRANCH:<id> preference, or null. */
export const branchIdOf = (p: string | null | undefined): string | null =>
    p && p.startsWith(BRANCH_PREFIX) ? p.slice(BRANCH_PREFIX.length) : null;

/**
 * Preference configuration result
 */
export interface PreferenceConfig {
    preferenceValue: Preference;
    showDropdown: boolean;
    hasBranches: boolean;
    isParent: boolean;
}

/**
 * Preference Service
 * Handles parent-child hierarchy preference logic based on user role and token
 * 
 * Logic:
 * 1. SUPER_ADMIN + has clientId + NO childId → Show dropdown (ALL/YOURS)
 * 2. SUPER_ADMIN + has clientId + has childId → Send only YOURS (no dropdown)
 * 3. Any other role + has clientId + NO childId → Send YOURS
 */
@Injectable({
    providedIn: 'root'
})
export class PreferenceService {

    private readonly PREFERENCE_KEY = 'zeste_preference';

    constructor(private tokenService: TokenService) { }

    /**
     * Get the preference configuration based on current user's role and token
     * @returns PreferenceConfig object with preference value and dropdown visibility
     */
    getPreferenceConfig(): PreferenceConfig {
        const roles = this.tokenService.getUserRoles();
        const clientId = this.tokenService.getClientId();
        const childId = this.tokenService.getChildId();

        // Robust role checking to handle both 'SUPER_ADMIN' and 'ROLE_SUPER_ADMIN'
        const isSuperAdmin = roles.some(role =>
            role.replace('ROLE_', '').toUpperCase() === 'SUPER_ADMIN'
        );

        const hasClientId = !!clientId;
        const hasChildId = !!childId;

        const storedDoYouHaveBranch = sessionStorage.getItem('zeste_do_you_have_branch');
        const doYouHaveBranch = storedDoYouHaveBranch !== null ? storedDoYouHaveBranch === 'true' : true;

        // 1. SUPER_ADMIN + clientId + NO childId + doYouHaveBranch === true → Show dropdown (ALL/YOURS)
        if (isSuperAdmin && hasClientId && !hasChildId && doYouHaveBranch) {
            const savedPreference = this.getSavedPreference(true, true, false);
            return {
                preferenceValue: savedPreference,
                showDropdown: true,
                hasBranches: true,
                isParent: true
            };
        }

        // 2. Otherwise (including when doYouHaveBranch is false) → Send YOURS (no dropdown, no branches)
        return {
            preferenceValue: PreferenceType.YOURS,
            showDropdown: false,
            hasBranches: false,
            isParent: false
        };
    }

    /**
     * Get the current preference value to send in API calls
     * @returns 'ALL' or 'YOURS'
     */
    getPreferenceValue(): Preference {
        const config = this.getPreferenceConfig();
        return config.preferenceValue;
    }

    /**
     * Check if the preference dropdown should be shown
     * @returns true if dropdown should be visible
     */
    shouldShowDropdown(): boolean {
        const config = this.getPreferenceConfig();
        return config.showDropdown;
    }

    /**
     * Save user's preference selection
     * @param preference - 'ALL' or 'YOURS'
     */
    savePreference(preference: Preference): void {
        sessionStorage.setItem(this.PREFERENCE_KEY, preference);
    }

    /**
     * Get saved preference from session storage
     * Defaults to ALL for SuperAdmin with branches, YOURS otherwise
     */
    private getSavedPreference(isSuperAdmin: boolean, hasClientId: boolean, hasChildId: boolean): Preference {
        const saved = sessionStorage.getItem(this.PREFERENCE_KEY);
        if (saved === PreferenceType.ALL || saved === PreferenceType.YOURS || (saved && /^BRANCH:[A-Za-z0-9_-]{1,64}$/.test(saved))) {
            return saved as Preference;
        }

        // Default logic for SuperAdmin with no childId
        if (isSuperAdmin && hasClientId && !hasChildId) {
            return PreferenceType.ALL;
        }

        return PreferenceType.YOURS;
    }

    /**
     * Clear saved preference (on logout)
     */
    clearPreference(): void {
        sessionStorage.removeItem(this.PREFERENCE_KEY);
        sessionStorage.removeItem('zeste_do_you_have_branch');
    }

    /**
     * Check if user is a parent account (has branches)
     */
    isParentAccount(): boolean {
        const stored = sessionStorage.getItem('zeste_do_you_have_branch');
        if (stored !== null) {
            return stored === 'true';
        }
        const config = this.getPreferenceConfig();
        return config.isParent;
    }

    /**
     * Check if user has branches/child hostels
     */
    hasBranches(): boolean {
        const stored = sessionStorage.getItem('zeste_do_you_have_branch');
        if (stored !== null) {
            return stored === 'true';
        }
        const config = this.getPreferenceConfig();
        return config.hasBranches;
    }

    /**
     * Get client ID from token
     */
    getClientId(): string | null {
        return this.tokenService.getClientId();
    }

    /**
     * Get child ID from token
     */
    getChildId(): string | null {
        // Branch id is issued as the `childClientId` claim.
        return this.tokenService.getChildId();
    }
}
