import { Injectable } from '@angular/core';

/**
 * Secure Token Service
 * Centralized service for secure token management following security best practices
 * 
 * Security Features:
 * - sessionStorage for temporary storage (clears on browser close)
 * - Token validation and expiration checks
 * - Secure token retrieval with null handling
 * - Centralized token management for consistency
 */
@Injectable({
    providedIn: 'root'
})
export class TokenService {

    // Storage keys - centralized for consistency
    private readonly STORAGE_KEYS = {
        ACCESS_TOKEN: 'zeste_access_token',
        TEMP_TOKEN: 'zeste_temp_token',
        USER_SESSION: 'zeste_user_session',
        FORCE_PASSWORD_CHANGE: 'zeste_force_pwd_change',
        CLIENT_ID: 'zeste_client_id',
        CHILD_ID: 'zeste_child_id'
    } as const;

    // Default client ID for onboarding (before user has their own)
    private readonly DEFAULT_ONBOARDING_CLIENT_ID = 'zeste07as';

    constructor() { }

    /**
     * Store access token securely in sessionStorage
     * @param token - JWT access token
     */
    setAccessToken(token: string): void {
        if (token) {
            sessionStorage.setItem(this.STORAGE_KEYS.ACCESS_TOKEN, token);
        }
    }

    /**
     * Get the current access token
     * @returns Token string or null if not available
     */
    getAccessToken(): string | null {
        return sessionStorage.getItem(this.STORAGE_KEYS.ACCESS_TOKEN);
    }

    /**
     * Store temporary token (used during password change flow)
     * @param token - Temporary JWT token
     */
    setTempToken(token: string): void {
        if (token) {
            sessionStorage.setItem(this.STORAGE_KEYS.TEMP_TOKEN, token);
        }
    }

    /**
     * Get temporary token
     * @returns Temp token string or null
     */
    getTempToken(): string | null {
        return sessionStorage.getItem(this.STORAGE_KEYS.TEMP_TOKEN);
    }

    /**
     * Check if a valid token exists and is not expired
     * @returns boolean indicating if user has valid token
     */
    hasValidToken(): boolean {
        const token = this.getAccessToken();
        if (!token) return false;

        try {
            const payload = this.decodeTokenPayload(token);
            if (!payload || !payload.exp) return false;

            // Check if token is expired (with 30 second buffer)
            const expirationTime = payload.exp * 1000;
            const currentTime = Date.now();
            return expirationTime > (currentTime + 30000);
        } catch {
            return false;
        }
    }

    /**
     * Decode JWT token payload
     * @param token - JWT token string
     * @returns Decoded payload object or null
     */
    decodeTokenPayload(token: string): any | null {
        try {
            if (!token) return null;
            const parts = token.split('.');
            if (parts.length < 2) return null;

            const base64Url = parts[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const padding = '='.repeat((4 - base64.length % 4) % 4);
            const decodedPayload = atob(base64 + padding);
            return JSON.parse(decodedPayload);
        } catch (error) {
            console.error('Error decoding token:', error);
            return null;
        }
    }

    /**
     * Get client ID from token or use default for onboarding
     * @param useDefaultForOnboarding - If true, returns default client ID for onboarding
     * @returns Client ID string
     */
    getClientId(useDefaultForOnboarding: boolean = false): string {
        if (useDefaultForOnboarding) {
            return this.DEFAULT_ONBOARDING_CLIENT_ID;
        }

        const token = this.getAccessToken();
        if (token) {
            const payload = this.decodeTokenPayload(token);
            if (payload?.clientId) {
                return payload.clientId;
            }
        }

        // Fallback to stored client ID or default
        return sessionStorage.getItem(this.STORAGE_KEYS.CLIENT_ID) || this.DEFAULT_ONBOARDING_CLIENT_ID;
    }

    /**
     * Store client ID
     * @param clientId - Client identifier
     */
    setClientId(clientId: string): void {
        if (clientId) {
            sessionStorage.setItem(this.STORAGE_KEYS.CLIENT_ID, clientId);
        }
    }

    /**
     * Store user session data
     * @param session - User session object
     */
    setUserSession(session: any): void {
        if (session) {
            sessionStorage.setItem(this.STORAGE_KEYS.USER_SESSION, JSON.stringify(session));
        }
    }

    /**
     * Get user session data
     * @returns User session object or null
     */
    getUserSession(): any | null {
        const sessionData = sessionStorage.getItem(this.STORAGE_KEYS.USER_SESSION);
        if (sessionData) {
            try {
                return JSON.parse(sessionData);
            } catch {
                return null;
            }
        }
        return null;
    }

    /**
     * Set force password change flag
     * @param required - Whether password change is required
     */
    setForcePasswordChange(required: boolean): void {
        if (required) {
            sessionStorage.setItem(this.STORAGE_KEYS.FORCE_PASSWORD_CHANGE, 'true');
        } else {
            sessionStorage.removeItem(this.STORAGE_KEYS.FORCE_PASSWORD_CHANGE);
        }
    }

    /**
     * Check if password change is required
     * @returns boolean
     */
    isForcePasswordChange(): boolean {
        return sessionStorage.getItem(this.STORAGE_KEYS.FORCE_PASSWORD_CHANGE) === 'true';
    }

    /**
     * Clear all authentication data (logout)
     */
    clearAllTokens(): void {
        Object.values(this.STORAGE_KEYS).forEach(key => {
            sessionStorage.removeItem(key);
        });
    }

    /**
     * Get the Bearer token header value
     * @returns Formatted Bearer token or empty string
     */
    getBearerToken(): string {
        const token = this.getAccessToken();
        return token ? `Bearer ${token}` : '';
    }

    /**
     * Get username from token
     * @returns Username string or null
     */
    getUsername(): string | null {
        const token = this.getAccessToken();
        if (token) {
            const payload = this.decodeTokenPayload(token);
            return payload?.sub || null;
        }
        return null;
    }

    /**
     * Get user roles from token
     * @returns Array of role strings
     */
    getUserRoles(): string[] {
        const token = this.getAccessToken();
        if (token) {
            const payload = this.decodeTokenPayload(token);
            return payload?.roles || [];
        }
        return [];
    }

    /**
     * Get child ID from token or session storage
     * @returns Child ID string or null
     */
    getChildId(): string | null {
        const token = this.getAccessToken();
        if (token) {
            const payload = this.decodeTokenPayload(token);
            if (payload?.childId) {
                return payload.childId;
            }
        }
        return sessionStorage.getItem(this.STORAGE_KEYS.CHILD_ID);
    }
}
