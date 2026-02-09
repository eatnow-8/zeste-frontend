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

/**
 * Preference configuration result
 */
export interface PreferenceConfig {
    preferenceValue: PreferenceType;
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

        // Implementation of requested logic:

        // 1. SUPER_ADMIN + clientId + NO childId → Show dropdown (ALL/YOURS)
        if (isSuperAdmin && hasClientId && !hasChildId) {
            const savedPreference = this.getSavedPreference(true, true, false);
            return {
                preferenceValue: savedPreference,
                showDropdown: true,
                hasBranches: true,
                isParent: true
            };
        }

        // 2. SUPER_ADMIN + clientId + HAS childId → Send YOURS (no dropdown)
        if (isSuperAdmin && hasClientId && hasChildId) {
            return {
                preferenceValue: PreferenceType.YOURS,
                showDropdown: false,
                hasBranches: false,
                isParent: false
            };
        }

        // 3. Any other role + clientId + NO childId → Send YOURS
        if (!isSuperAdmin && hasClientId && !hasChildId) {
            return {
                preferenceValue: PreferenceType.YOURS,
                showDropdown: false,
                hasBranches: false,
                isParent: false
            };
        }

        // Default fallback: YOURS with no dropdown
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
    getPreferenceValue(): PreferenceType {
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
    savePreference(preference: PreferenceType): void {
        sessionStorage.setItem(this.PREFERENCE_KEY, preference);
    }

    /**
     * Get saved preference from session storage
     * Defaults to ALL for SuperAdmin with branches, YOURS otherwise
     */
    private getSavedPreference(isSuperAdmin: boolean, hasClientId: boolean, hasChildId: boolean): PreferenceType {
        const saved = sessionStorage.getItem(this.PREFERENCE_KEY);
        if (saved === PreferenceType.ALL || saved === PreferenceType.YOURS) {
            return saved as PreferenceType;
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
    }

    /**
     * Check if user is a parent account (has branches)
     */
    isParentAccount(): boolean {
        const config = this.getPreferenceConfig();
        return config.isParent;
    }

    /**
     * Check if user has branches/child hostels
     */
    hasBranches(): boolean {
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
        const token = this.tokenService.getAccessToken();
        if (!token) return null;

        const payload = this.tokenService.decodeTokenPayload(token);
        return payload?.childId || null;
    }
}
