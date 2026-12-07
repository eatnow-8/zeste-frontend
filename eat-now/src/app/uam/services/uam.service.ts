import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject, forkJoin, of } from 'rxjs';
import { catchError, finalize, map, switchMap, tap } from 'rxjs/operators';
import { ApiService } from '../../common-library/services/api.service';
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
    UamUserCreateRequest,
    UamUserUpdateRequest,
    UamSingleUserResponse,
    UamUserInquiryRequest,
    UamLogoutRequest,
    UamLogoutResponse,
    UamPrivilege,
    UamPrivilegeCreateRequest,
    UamPrivilegeUpdateRequest,
    UamPrivilegeSaveResponse
} from '../models/uam.models';

/** Largest page the server accepts; used to fetch the full permission list in few calls. */
const PRIVILEGE_PAGE_SIZE = 500;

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
        private preferenceService: PreferenceService,
        private apiService: ApiService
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
    createUser(user: UamUserCreateRequest): Observable<UamSingleUserResponse> {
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
    updateUser(user: UamUserUpdateRequest): Observable<UamSingleUserResponse> {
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
     * Loads every permission: there are more than 100, so all pages are requested
     * (first page to learn the total, then the remaining pages in parallel).
     */
    getAllPrivilegesList(): Observable<UamPrivilege[]> {
        const records = (res: UamPrivilegeResponse): UamPrivilege[] =>
            res?.data?.records ?? res?.data?.content ?? [];
        const total = (res: UamPrivilegeResponse): number =>
            res?.data?.totalCount ?? res?.data?.totalElements ?? res?.totalCount ?? records(res).length;
        const ensureOk = (res: UamPrivilegeResponse): UamPrivilegeResponse => {
            if (!res?.success) {
                throw new Error(res?.message || 'Failed to load permissions');
            }
            return res;
        };

        return this.getAllPrivileges(0, PRIVILEGE_PAGE_SIZE).pipe(
            map(ensureOk),
            switchMap(first => {
                const firstRecords = records(first);
                // The first page is full when more exist, so its length is the page size the
                // server actually used (it may cap the requested size).
                const pageSize = firstRecords.length || PRIVILEGE_PAGE_SIZE;
                const pages = Math.ceil(total(first) / pageSize);
                if (pages <= 1 || firstRecords.length === 0) {
                    return of(firstRecords);
                }
                const rest = Array.from({ length: pages - 1 }, (_, i) =>
                    this.getAllPrivileges(i + 1, pageSize).pipe(map(ensureOk), map(records))
                );
                return forkJoin(rest).pipe(map(more => firstRecords.concat(...more)));
            }),
            // Drop duplicates in case the list changed between page requests.
            map(list => {
                const seen = new Set<string>();
                return list.filter(p => {
                    const key = p.privilegeId || p.id || p.code;
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                });
            })
        );
    }

    /** CEO only: add a permission row (POST /uam/privileges/create). */
    createPrivilege(req: UamPrivilegeCreateRequest): Observable<UamPrivilegeSaveResponse> {
        return this.apiService.doPost<UamPrivilegeSaveResponse>(APIPath.UAM_PRIVILEGES_CREATE, { requestObject: req });
    }

    /** CEO only: correct a permission row (POST /uam/privileges/update). */
    updatePrivilege(req: UamPrivilegeUpdateRequest): Observable<UamPrivilegeSaveResponse> {
        return this.apiService.doPost<UamPrivilegeSaveResponse>(APIPath.UAM_PRIVILEGES_UPDATE, { requestObject: req });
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
