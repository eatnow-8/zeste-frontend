import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { TokenService } from '../../common-library/services/token.service';
import { APIPath } from '../../common-library/api-enum';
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

    constructor(
        private http: HttpClient,
        private tokenService: TokenService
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
            requestObject: { page, size }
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
     * Inquiry users by filter
     * @param username Username to search for
     * @param page Page index
     * @param size Page size
     */
    inquiryUser(username: string, page: number = 0, size: number = 10): Observable<GetAllUsersResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_USERS_INQUIRY}`;
        const requestBody: UamUserInquiryRequest = {
            requestObject: {
                filters: { username },
                page,
                size
            }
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
            requestObject: { page, size }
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
     * Fetch role details by name
     * @param roleName Name of the role to inquire
     */
    inquiryRole(roleName: string): Observable<UamSingleRoleResponse> {
        const apiUrl = `${this.getUamApiBaseUrl()}${APIPath.UAM_ROLES_INQUIRY}`;
        const requestBody = { requestObject: { roleName } };

        this.loadingSubject.next(true);
        return this.http.post<UamSingleRoleResponse>(apiUrl, requestBody, {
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
        const requestBody = { requestObject: { page, size } };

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
