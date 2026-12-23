/**
 * Authentication Models
 * Contains interfaces for login request/response and user authentication
 */

/**
 * Login Request Object
 * Wrapper for login credentials
 */
export interface LoginRequest {
    requestObject: {
        username: string;
        password: string;
        otp?: string;
    };
}

/**
 * Login Response Data
 * Contains authentication details returned from the server
 */
export interface LoginResponseData {
    forcePasswordChange: boolean;
    roles: string[] | null;
    token: string;
    /** Password accepted, two-factor code still needed (no token). */
    mfaRequired?: boolean;
    /** Effective privileges as MODULE:ACTION strings, e.g. "TENANT:CREATE". */
    permissions?: string[];
    /** Data scope of the user: whole platform, whole hostel, one branch, or own records. */
    scope?: UserScope;
}

export type UserScope = 'PLATFORM' | 'CLIENT' | 'BRANCH' | 'SELF';

/**
 * API Base Response
 * Standard API response wrapper used across the application
 */
export interface ApiResponse<T> {
    data: T;
    message: string;
    status: number;
    success: boolean;
}

/**
 * Login Response
 * Complete login API response
 */
export type LoginResponse = ApiResponse<LoginResponseData>;

/**
 * Decoded JWT Token
 * Structure of the decoded JWT token payload
 */
export interface DecodedToken {
    sub: string;                // Username (usually default)
    username?: string;          // Username (alternative field)
    roles: string[];            // User roles
    clientId: string;           // Client identifier
    childClientId?: string;     // Branch identifier issued by UAM
    /** @deprecated legacy claim name; the backend issues `childClientId`. */
    childId?: string;
    pwdChangeOnly?: boolean;    // Token only valid for changing a temporary password
    iat: number;                // Issued at timestamp
    exp: number;                // Expiration timestamp
}

/**
 * User Session
 * Represents the current authenticated user session
 */
export interface UserSession {
    username: string;
    token: string;
    roles: string[];
    clientId: string;
    childId?: string;           // Branch identifier (from the `childClientId` claim)
    permissions?: string[];
    scope?: UserScope;
    issuedAt: Date;
    expiresAt: Date;
    forcePasswordChange: boolean;
}

/** Reads the branch id from a decoded token, accepting the legacy claim name. */
export function branchIdFromToken(token: DecodedToken | null | undefined): string | undefined {
    return token?.childClientId || token?.childId || undefined;
}

/**
 * Auth State
 * Represents the current authentication state
 */
export interface AuthState {
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;
    user: UserSession | null;
}

/**
 * Change Password Request Object
 * Wrapper for password change credentials
 */
export interface ChangePasswordRequest {
    requestObject: {
        username: string;
        oldPassword: string;
        newPassword: string;
        otp?: string;
    };
}

/**
 * Change Password Response Data
 * Contains details returned from the password change API
 */
export interface ChangePasswordResponseData {
    message?: string;
}

/**
 * Change Password Response
 * Complete change password API response
 */
export type ChangePasswordResponse = ApiResponse<ChangePasswordResponseData | null>;
