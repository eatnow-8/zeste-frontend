import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, finalize, tap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { TokenService } from '../../common-library/services/token.service';
import { APIPath } from '../../common-library/api-enum';
import { PreferenceService } from '../../common-library/services/preference.service';
import {
    UamRequest,
    GetAllUsersResponse,
    GetAllRolesResponse,
    UamRole,
    UamSingleRoleResponse,
    UamPrivilegeResponse,
    UamUser,
    UamSingleUserResponse,
    UamUserInquiryRequest,
    UamLogoutRequest,
    UamLogoutResponse
} from '../models/uam.models';

/**
 * UAM (User Access Management) Service
 * Handles API calls for Users, Roles, and Privileges
 * 
 * Standards:
 * - Bearer token authentication
 * - No Client-ID required in headers for these APIs
 * - Centralized loading state and error handling
 */
@Injectable({
    providedIn: 'root'
})
export class UamService {

    private loadingSubject = new BehaviorSubject<boolean>(false);
    public loading$ = this.loadingSubject.asObservable();

    private usersSubject = new BehaviorSubject<UamUser[]>([]);
    public users$ = this.usersSubject.asObservable();

    private totalUsersSubject = new BehaviorSubject<number>(0);
    public totalUsers$ = this.totalUsersSubject.asObservable();

    private rolesSubject = new BehaviorSubject<UamRole[]>([]);
    public roles$ = this.rolesSubject.asObservable();

    constructor(
        private http: HttpClient,
        private tokenService: TokenService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Get the UAM API base URL from environment
     */
    private getUamApiBaseUrl(): string {
        return environment.uamApiBaseUrl;
    }

    /**
     * Create HTTP headers for UAM API requests
     * Only includes Content-Type and Bearer token
     */
    private createHttpHeaders(): HttpHeaders {
        let headers = new HttpHeaders({
            'Content-Type': 'application/json; charset=utf-8'
        });

        const token = this.tokenService.getAccessToken();
        if (token) {
            headers = headers.set('Authorization', `Bearer ${token}`);
        }

        return headers;
    }

    /**
     * Fetch all users with pagination
     * 
     * @param page - Page number (0-indexed)
     * @param size - Number of records per page
     */
    getAllUsers(page: number, size: number): Observable<GetAllUsersResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_USERS_GET_ALL}`;

        const requestBody: UamRequest = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { page, size }
        };

        this.loadingSubject.next(true);

        return this.http.post<GetAllUsersResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            tap(res => {
              if (res.success && res.data) {
                this.usersSubject.next(res.data.content || []);
                this.totalUsersSubject.next(res.data.totalElements || 0);
              }
            }),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Create a new user
     * @param user User data
     */
    createUser(user: UamUser): Observable<UamSingleUserResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_USERS_CREATE}`;
        const requestBody = { requestObject: user };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleUserResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Update an existing user
     * @param user User data to update
     */
    updateUser(user: UamUser): Observable<UamSingleUserResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_USERS_UPDATE}`;
        const requestBody = { requestObject: user };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleUserResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Inquiry user by ID
     * @param id User ID to inquire
     */
    inquiryUser(id: string): Observable<UamSingleUserResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_USERS_INQUIRY}`;
        const requestBody = {
            requestObject: { id }
        };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleUserResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Logout the current user
     * @param username The username of the user to logout
     */
    logout(username: string): Observable<UamLogoutResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.AUTH_LOGOUT}`;
        const requestBody: UamLogoutRequest = {
            requestObject: { username }
        };

        this.loadingSubject.next(true);
        return this.http.post<UamLogoutResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Fetch all roles with pagination
     * 
     * @param page - Page number (0-indexed)
     * @param size - Number of records per page
     */
    getAllRoles(page: number, size: number): Observable<GetAllRolesResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_ROLES_GET_ALL}`;

        const requestBody: UamRequest = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { page, size }
        };

        this.loadingSubject.next(true);

        return this.http.post<GetAllRolesResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            tap(res => {
              if (res.success && res.data) {
                this.rolesSubject.next(res.data.content || []);
              }
            }),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Create a new role
     * @param role Role data
     */
    createRole(role: UamRole): Observable<UamSingleRoleResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_ROLES_CREATE}`;
        const requestBody = { requestObject: role };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleRoleResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Update an existing role
     * @param role Role data with ID
     */
    updateRole(role: UamRole): Observable<UamSingleRoleResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_ROLES_UPDATE}`;
        const requestBody = { requestObject: role };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleRoleResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Fetch role details by ID
     * @param id ID of the role to inquire
     */
    inquiryRole(id: string): Observable<UamSingleRoleResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_ROLES_INQUIRY}`;
        const requestBody = { requestObject: { id } };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleRoleResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Search roles by filters
     * @param filters Filters object (e.g. { roleName: 'ADMIN' })
     * @param page Page number (0-indexed)
     * @param size Number of records per page
     */
    searchRoles(filters: Record<string, any>, page: number, size: number): Observable<GetAllRolesResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_ROLES_SEARCH}`;
        const requestBody = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { filters, page, size }
        };

        this.loadingSubject.next(true);
        return this.http.post<GetAllRolesResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Search users by filters
     * @param filters Filters object (e.g. { username: 'john' })
     * @param page Page number (0-indexed)
     * @param size Number of records per page
     */
    searchUsers(filters: Record<string, any>, page: number, size: number): Observable<GetAllUsersResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_USERS_SEARCH}`;
        const requestBody = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { filters, page, size }
        };

        this.loadingSubject.next(true);
        return this.http.post<GetAllUsersResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Search privileges by filters
     * @param filters Filters object (e.g. { code: 'PRIV_POST' })
     * @param page Page number (0-indexed)
     * @param size Number of records per page
     */
    searchPrivileges(filters: Record<string, any>, page: number, size: number): Observable<UamPrivilegeResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_PRIVILEGES_SEARCH}`;
        const requestBody = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { filters, page, size }
        };

        this.loadingSubject.next(true);
        return this.http.post<UamPrivilegeResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Fetch all privileges with pagination
     * @param page Page number
     * @param size Page size
     */
    getAllPrivileges(page: number, size: number): Observable<UamPrivilegeResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_PRIVILEGES_GET_ALL}`;
        const requestBody = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { page, size }
        };

        this.loadingSubject.next(true);
        return this.http.post<UamPrivilegeResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Global Error Handler for UAM APIs
     */
    private handleError(error: HttpErrorResponse): Observable<never> {
        let errorMessage = 'An error occurred while communicating with User Access Management.';

        if (error.status === 0) {
            errorMessage = 'Cannot connect to UAM server. Please check your connection.';
        } else if (error.status === 401) {
            errorMessage = 'Session expired. Please log in again.';
        } else if (error.status === 403) {
            errorMessage = 'You do not have permission to access these records.';
        } else if (error.error?.message) {
            errorMessage = error.error.message;
        }

        console.error('UAM Service Error:', error);
        return throwError(() => new Error(errorMessage));
    }
}
