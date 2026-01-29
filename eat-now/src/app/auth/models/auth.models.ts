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
}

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
    sub: string;                // Username/Subject
    roles: string[];            // User roles
    clientId: string;           // Client identifier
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
    issuedAt: Date;
    expiresAt: Date;
    forcePasswordChange: boolean;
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
