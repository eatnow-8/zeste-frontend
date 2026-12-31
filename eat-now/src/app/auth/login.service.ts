import { Injectable, inject, Injector } from '@angular/core';
import { ServerNoticeService } from '../common-library/services/server-notice.service';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject, of } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';
import {
  LoginRequest,
  LoginResponse,
  LoginResponseData,
  UserSession,
  DecodedToken,
  ChangePasswordRequest,
  ChangePasswordResponse,
  ApiResponse,
  branchIdFromToken
} from './models/auth.models';
import { StorageKeys } from '../common-library/constants/storage-keys.constants';

import { MatDialog } from '@angular/material/dialog';

/**
 * Authentication Service
 * Handles user authentication, session management, and token operations
 */
@Injectable({
  providedIn: 'root'
})
export class LoginService {
  private readonly injector = inject(Injector);

  // Authentication state observable
  private authStateSubject = new BehaviorSubject<boolean>(this.hasValidToken());
  public authState$ = this.authStateSubject.asObservable();

  // Loading state for UI
  private loadingSubject = new BehaviorSubject<boolean>(false);
  public loading$ = this.loadingSubject.asObservable();

  // Storage keys — single source of truth in StorageKeys constants

  private expirationTimer: any;
  /** Temporary password, held in memory only for the forced change-password screen. */
  private loginPassword: string | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    private dialog: MatDialog
  ) {
    // Start monitoring on service initialization if user is already logged in
    this.startTokenMonitoring();
  }

  /**
   * Get the UAM API base URL from environment configuration
   */
  private getUamBaseUrl(): string {
    return environment.uamApiBaseUrl;
  }

  /**
   * Create HTTP headers for API requests
   */
  private createHttpOptions(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8'
    });
  }

  /**
   * Authenticate user with username and password
   * @param username - User's username
   * @param password - User's password
   * @returns Observable with login response
   */
  login(username: string, password: string, otp?: string): Observable<LoginResponse> {
    const loginRequest: LoginRequest = {
      requestObject: {
        username: username,
        password: password,
        ...(otp ? { otp } : {})
      }
    };

    const apiUrl = `${this.getUamBaseUrl()}/auth/login`;

    this.loadingSubject.next(true);

    return this.http.post<LoginResponse>(apiUrl, loginRequest, {
      headers: this.createHttpOptions()
    }).pipe(
      tap(response => {
        this.loadingSubject.next(false);
        // The backend reports wrong credentials / lockout as HTTP 200 with success:false.
        // Two-factor account: the password is right but no token exists until a code is sent too.
        if (response?.success && response.data?.mfaRequired) return;
        if (!response?.success || !response.data?.token) {
          throw new Error(response?.message || 'Invalid username or password.');
        }
        // Keep the password IN MEMORY only, and only for the forced change-password screen
        // (temporary password). v2 guide: never persist passwords in browser storage.
        this.loginPassword = response.data.forcePasswordChange ? password : null;
        sessionStorage.removeItem(StorageKeys.LOGIN_PWD); // purge values stored by older builds
        this.handleSuccessfulLogin(response.data, username);
      }),
      catchError(error => error instanceof HttpErrorResponse
        ? this.handleLoginError(error)
        : throwError(() => error))
    );
  }

  /**
   * Handle successful login response
   * @param data - Login response data containing token and user info
   */
  private handleSuccessfulLogin(data: LoginResponseData, loginUsername?: string): void {
    // Store token
    sessionStorage.setItem(StorageKeys.ACCESS_TOKEN, data.token);
    sessionStorage.setItem(StorageKeys.TEMP_TOKEN, data.token);

    // Store force password change flag
    // Always overwrite: a stale 'true' from the previous login must not outlive a successful change.
    if (data.forcePasswordChange) {
      sessionStorage.setItem(StorageKeys.FORCE_PASSWORD_CHANGE, 'true');
    } else {
      sessionStorage.removeItem(StorageKeys.FORCE_PASSWORD_CHANGE);
    }

    // Decode token and create user session
    const decodedToken = this.decodeToken(data.token);
    if (decodedToken) {
      // Prioritize roles from API response data if available, otherwise use from token
      const userRoles = (data.roles && data.roles.length > 0) ? data.roles : (decodedToken.roles || []);

      // Store client ID from token
      if (decodedToken.clientId) {
        sessionStorage.setItem(StorageKeys.CLIENT_ID, decodedToken.clientId);
      }

      // Store branch ID (JWT claim `childClientId`) for branch-scoped users
      const branchId = branchIdFromToken(decodedToken);
      if (branchId) {
        sessionStorage.setItem(StorageKeys.CHILD_ID, branchId);
      }

      const userSession: UserSession = {
        username: decodedToken.sub || (decodedToken as any).username || loginUsername || '',
        token: data.token,
        roles: userRoles,
        clientId: decodedToken.clientId,
        childId: branchId,
        permissions: data.permissions || [],
        scope: data.scope,
        issuedAt: new Date(decodedToken.iat * 1000),
        expiresAt: new Date(decodedToken.exp * 1000),
        forcePasswordChange: data.forcePasswordChange
      };
      sessionStorage.setItem(StorageKeys.USER_SESSION, JSON.stringify(userSession));
    }

    // Update auth state
    this.authStateSubject.next(true);

    // Start proactive token monitoring
    this.startTokenMonitoring();
  }

  /**
   * Handle login errors
   * @param error - HTTP error response
   */
  private handleLoginError(error: HttpErrorResponse): Observable<never> {
    this.loadingSubject.next(false);

    let errorMessage = 'An unexpected error occurred. Please try again.';

    if (error.status === 0) {
      errorMessage = 'Unable to connect to the server. Please check your internet connection.';
    } else if (error.status === 401) {
      errorMessage = 'Invalid username or password.';
    } else if (error.status === 429) {
      errorMessage = 'Too many attempts. Please wait a few minutes and try again.';
    } else if (error.status === 403) {
      errorMessage = 'Access denied. Please contact administrator.';
    } else if (error.status === 404) {
      errorMessage = 'Service not available. Please try again later.';
    } else if (error.status >= 500) {
      errorMessage = 'Server error. Please try again later.';
    } else if (error.error?.message) {
      errorMessage = error.error.message;
    }

    return throwError(() => new Error(errorMessage));
  }

  /**
   * Decode JWT token to extract payload
   * @param token - JWT token string
   * @returns Decoded token payload or null if invalid
   */
  private decodeToken(token: string): DecodedToken | null {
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
   * Check if user is logged in (has valid token)
   */
  isUserLoggedIn(): boolean {
    return this.hasValidToken();
  }

  /**
   * Check if a valid token exists in session storage
   */
  private hasValidToken(): boolean {
    const token = sessionStorage.getItem(StorageKeys.ACCESS_TOKEN) || sessionStorage.getItem(StorageKeys.TEMP_TOKEN);
    if (!token) return false;

    // Check token expiration
    const decodedToken = this.decodeToken(token);
    if (!decodedToken) return false;

    const expirationDate = new Date(decodedToken.exp * 1000);
    return expirationDate > new Date();
  }

  /**
   * Get current user session from storage
   */
  getUserSession(): UserSession | null {
    const sessionData = sessionStorage.getItem(StorageKeys.USER_SESSION);
    if (!sessionData) return null;

    try {
      return JSON.parse(sessionData);
    } catch {
      return null;
    }
  }

  /**
   * Get stored authentication token
   */
  getToken(): string | null {
    return sessionStorage.getItem(StorageKeys.ACCESS_TOKEN);
  }

  /**
   * Get user roles from session
   */
  getUserRoles(): string[] {
    const session = this.getUserSession();
    return session?.roles || [];
  }

  /**
   * Check if password change is required
   */
  isPasswordChangeRequired(): boolean {
    return sessionStorage.getItem(StorageKeys.FORCE_PASSWORD_CHANGE) === 'true';
  }

  /**
   * Clear password change flag after successful password update
   */
  clearPasswordChangeFlag(): void {
    sessionStorage.removeItem(StorageKeys.FORCE_PASSWORD_CHANGE);
    const session = this.getUserSession();
    if (session) {
      session.forcePasswordChange = false;
      sessionStorage.setItem(StorageKeys.USER_SESSION, JSON.stringify(session));
    }
  }

  /**
   * Check whether the user holds a MODULE:ACTION permission from the login response,
   * e.g. hasPermission('TENANT', 'CREATE'). CEO always passes.
   */
  hasPermission(module: string, action?: string): boolean {
    const session = this.getUserSession();
    if (session?.roles?.includes('CEO')) return true;
    const perms = session?.permissions || [];
    const m = module.toUpperCase();
    return action
      ? perms.includes(`${m}:${action.toUpperCase()}`)
      : perms.some(p => p.startsWith(`${m}:`));
  }

  /**
   * Revoke the token on the server (best effort), then clear the local session.
   * Use this for every user-initiated logout so the token cannot be reused.
   */
  logoutEverywhere(): void {
    const token = this.getToken();
    if (!token) {
      this.logout();
      return;
    }
    this.http.post(`${this.getUamBaseUrl()}/auth/logout`, { requestObject: {} }, {
      headers: this.createHttpOptions().set('Authorization', `Bearer ${token}`)
    }).pipe(catchError(() => of(null)))
      .subscribe(() => this.logout());
  }

  /**
   * Logout user and clear all session data (local only — see logoutEverywhere)
   */
  logout(): void {
    // Clear expiration timer
    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
      this.expirationTimer = null;
    }

    // Close all open dialogs
    this.dialog.closeAll();

    // Clear all session storage
    sessionStorage.removeItem(StorageKeys.ACCESS_TOKEN);
    sessionStorage.removeItem(StorageKeys.TEMP_TOKEN);
    sessionStorage.removeItem(StorageKeys.USER_SESSION);
    sessionStorage.removeItem(StorageKeys.FORCE_PASSWORD_CHANGE);
    sessionStorage.removeItem(StorageKeys.CLIENT_ID);
    sessionStorage.removeItem(StorageKeys.CHILD_ID);
    sessionStorage.removeItem(StorageKeys.LOGIN_PWD);
    // Personal data cached for the profile screens must not outlive the session on a shared device.
    ['zeste_user_profile', 'zeste_user_profile_avatar', 'zeste_avatar_file_name', 'loginOtpTarget', 'hostel_onboarding_draft'].forEach(k => localStorage.removeItem(k));
    this.loginPassword = null;

    // Update auth state
    this.authStateSubject.next(false);

    // Navigate to login
    this.router.navigate(['/auth/login']);
  }

  /**
   * Proactive token monitoring
   * Sets a timer to automatically log out when the token expires
   */
  private startTokenMonitoring(): void {
    // Clear existing timer if any
    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
    }

    const token = sessionStorage.getItem(StorageKeys.ACCESS_TOKEN) || sessionStorage.getItem(StorageKeys.TEMP_TOKEN);
    if (!token) return;

    const decodedToken = this.decodeToken(token);
    if (!decodedToken || !decodedToken.exp) return;

    const expirationTime = decodedToken.exp * 1000;
    const currentTime = Date.now();
    const delay = expirationTime - currentTime;

    if (delay > 0) {
      // Set timer to logout exactly when token expires
      this.expirationTimer = setTimeout(() => {
        console.warn('Session expired. Logging out automatically.');
        this.injector.get(ServerNoticeService).warn('Your session has ended. Please sign in again.');
        this.logout();
      }, delay);
    } else {
      // Token already expired
      this.logout();
    }
  }

  /**
   * Check if user has a specific role
   * @param role - Role to check
   */
  hasRole(role: string): boolean {
    const roles = this.getUserRoles();
    return roles.includes(role);
  }

  /**
   * Check if user has any of the specified roles
   * @param roles - Array of roles to check
   */
  hasAnyRole(roles: string[]): boolean {
    const userRoles = this.getUserRoles();
    const normalizedUserRoles = userRoles.map(r => r.replace('ROLE_', '').toUpperCase());
    const normalizedRequiredRoles = roles.map(r => r.replace('ROLE_', '').toUpperCase());

    return normalizedRequiredRoles.some(role => normalizedUserRoles.includes(role));
  }

  /**
   * Get the password used during login
   */
  getLoginPassword(): string | null {
    return this.loginPassword;
  }

  /**
   * Clear the temporary login password from memory
   */
  clearLoginPassword(): void {
    this.loginPassword = null;
    sessionStorage.removeItem(StorageKeys.LOGIN_PWD);
  }

  /**
   * Clear all password related flags
   */
  clearPasswordFlags(): void {
    sessionStorage.removeItem(StorageKeys.FORCE_PASSWORD_CHANGE);
    sessionStorage.removeItem(StorageKeys.LOGIN_PWD);
    this.loginPassword = null;
  }

  /**
   * Get current username from session
   */
  getUsername(): string | null {
    const session = this.getUserSession();
    return session?.username || null;
  }

  /**
   * Change user password
   * @param oldPassword - Current/temporary password
   * @param newPassword - New password to set
   * @returns Observable with change password response
   */
  changePassword(oldPassword: string, newPassword: string, otp?: string): Observable<ChangePasswordResponse> {
    const username = this.getUsername();

    if (!username) {
      return throwError(() => new Error('User session not found. Please login again.'));
    }

    const changePasswordRequest: ChangePasswordRequest = {
      requestObject: {
        username: username,
        oldPassword: oldPassword,
        newPassword: newPassword,
        ...(otp ? { otp } : {})
      }
    };

    const apiUrl = `${this.getUamBaseUrl()}/auth/change-password`;

    this.loadingSubject.next(true);

    return this.http.post<ChangePasswordResponse>(apiUrl, changePasswordRequest, {
      headers: this.createHttpOptions()
    }).pipe(
      tap(response => {
        this.loadingSubject.next(false);
        if (response.success) {
          // The backend revokes every token issued before the change, so the
          // current session is dead: callers must send the user back to login.
          this.clearPasswordChangeFlag();
        }
      }),
      catchError(error => error instanceof HttpErrorResponse
        ? this.handleChangePasswordError(error)
        : throwError(() => error))
    );
  }

  /**
   * Change the password, then sign in again with the new one.
   * Needed because a successful change revokes every existing token (including the current one).
   */
  changePasswordAndSignIn(oldPassword: string, newPassword: string): Observable<LoginResponse> {
    const username = this.getUsername();
    return this.changePassword(oldPassword, newPassword).pipe(
      switchMap(response => {
        if (!response?.success) {
          return throwError(() => new Error(response?.message || 'Failed to change password.'));
        }
        if (!username) {
          return throwError(() => new Error('Password changed. Please log in again.'));
        }
        return this.login(username, newPassword);
      }),
      tap(() => this.clearLoginPassword())
    );
  }

  /** Landing route for the signed-in user. */
  homeRoute(): string {
    if (this.hasAnyRole(['TENANT'])) return '/core/tenant/home';
    return this.hasAnyRole(['VENDOR']) ? '/core/inventory/vendor-dashboard' : '/core/dashboard';
  }

  /**
   * Handle change password errors
   * @param error - HTTP error response
   */
  private handleChangePasswordError(error: HttpErrorResponse): Observable<never> {
    this.loadingSubject.next(false);

    let errorMessage = 'Failed to change password. Please try again.';

    if (error.status === 0) {
      errorMessage = 'Unable to connect to the server. Please check your internet connection.';
    } else if (error.status === 400) {
      errorMessage = error.error?.message || 'Invalid request. Please check your input.';
    } else if (error.status === 401) {
      errorMessage = 'Invalid current password.';
    } else if (error.status === 429) {
      errorMessage = 'Too many attempts. Please wait a few minutes and try again.';
    } else if (error.status === 403) {
      errorMessage = 'Access denied. Please contact administrator.';
    } else if (error.status >= 500) {
      errorMessage = 'Server error. Please try again later.';
    } else if (error.error?.message) {
      errorMessage = error.error.message;
    }

    return throwError(() => new Error(errorMessage));
  }

  /**
   * Request a temporary password by email.
   * The backend looks the user up by username (new users' username is their lowercased email)
   * and always answers generically, so the UI must not reveal whether the account exists.
   */
  forgotPassword(username: string): Observable<ApiResponse<null>> {
    const apiUrl = `${this.getUamBaseUrl()}/auth/forgot-password`;
    this.loadingSubject.next(true);

    return this.http.post<ApiResponse<null>>(apiUrl, { requestObject: { username: username.trim() } }, {
      headers: this.createHttpOptions()
    }).pipe(
      tap(response => {
        this.loadingSubject.next(false);
        if (!response?.success) {
          throw new Error(response?.message || 'Failed to send reset request');
        }
      }),
      catchError(error => {
        this.loadingSubject.next(false);
        if (error instanceof HttpErrorResponse && error.status === 429) {
          return throwError(() => new Error('Too many requests. Please wait a few minutes and try again.'));
        }
        return throwError(() => new Error(error?.error?.message || error?.message || 'Failed to send reset request'));
      })
    );
  }

  /**
   * Set a new password using the emailed temporary password.
   * There is no separate reset endpoint: change-password accepts the temporary password as oldPassword.
   */
  resetPassword(data: { username: string; tempPassword: string; newPassword: string }): Observable<ChangePasswordResponse> {
    const request: ChangePasswordRequest = {
      requestObject: {
        username: data.username.trim(),
        oldPassword: data.tempPassword,
        newPassword: data.newPassword
      }
    };
    this.loadingSubject.next(true);

    return this.http.post<ChangePasswordResponse>(`${this.getUamBaseUrl()}/auth/change-password`, request, {
      headers: this.createHttpOptions()
    }).pipe(
      tap(response => {
        this.loadingSubject.next(false);
        if (!response?.success) {
          throw new Error(response?.message || 'Failed to reset password');
        }
      }),
      catchError(error => error instanceof HttpErrorResponse
        ? this.handleChangePasswordError(error)
        : throwError(() => error))
    );
  }
}
