import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { TokenService } from './token.service';
import { APIPath } from '../api-enum';
import {
    BranchOnboardingRequest,
    BranchOnboardingResponse,
    UpdateClientConfigRequest,
    ClientConfigResponse,
    GetAllBranchesRequest,
    GetAllBranchesResponse,
    BranchData
} from '../models/branch.models';

/**
 * Branch Management Service
 * Handles all API calls related to parent-child hostel hierarchy
 */
@Injectable({
    providedIn: 'root'
})
export class BranchService {

    private loadingSubject = new BehaviorSubject<boolean>(false);
    public loading$ = this.loadingSubject.asObservable();

    constructor(
        private http: HttpClient,
        private tokenService: TokenService
    ) { }

    /**
     * Get Zeste API base URL
     */
    private getZesteApiBaseUrl(): string {
        return environment.zesteApiBaseUrl;
    }

    /**
     * Create HTTP headers with authorization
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
     * Submit branch/child hostel onboarding
     * @param branchData - Branch onboarding request
     */
    submitBranchOnboarding(branchData: BranchOnboardingRequest): Observable<BranchOnboardingResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}/zestecore/branches/create`;

        this.loadingSubject.next(true);

        return this.http.post<BranchOnboardingResponse>(apiUrl, branchData, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Update client configuration for branches
     * @param clientId - Client identifier
     * @param hasBranches - Whether client has branches
     */
    updateClientBranchConfig(clientId: string, hasBranches: boolean): Observable<ClientConfigResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}/zestecore/client-config/update`;

        const request: UpdateClientConfigRequest = {
            requestObject: {
                clientId: clientId,
                hasBranches: hasBranches
            }
        };

        this.loadingSubject.next(true);

        return this.http.post<ClientConfigResponse>(apiUrl, request, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Get client configuration
     * @param clientId - Client identifier
     */
    getClientConfig(clientId: string): Observable<ClientConfigResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}/zestecore/client-config/get`;

        const request = {
            requestObject: clientId
        };

        this.loadingSubject.next(true);

        return this.http.post<ClientConfigResponse>(apiUrl, request, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Get all branches for a parent client.
     * zestecore has no /branches controller: branches are client_onboarding records whose
     * parentClientId is the owner's clientId, so this uses /zestecore/onboarding/search
     * (preference ALL so an owner sees its branches) and maps the records to BranchData.
     * @param parentClientId - Parent client identifier
     * @param page - Page number (0-based)
     * @param size - Page size
     */
    getAllBranches(parentClientId: string, page: number, size: number): Observable<GetAllBranchesResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_SEARCH}`;

        const request = {
            preference: 'ALL',
            requestObject: {
                filters: { parentClientId },
                page,
                size
            }
        };

        this.loadingSubject.next(true);

        return this.http.post<any>(apiUrl, request, {
            headers: this.createHttpHeaders()
        }).pipe(
            map((res): GetAllBranchesResponse => {
                const records: any[] = res?.data?.records || [];
                const total = Number(res?.data?.totalCount ?? records.length) || 0;
                return {
                    success: !!res?.success,
                    message: res?.message,
                    status: res?.status,
                    data: res?.success ? {
                        branches: records.map((r: any): BranchData => ({
                            id: r.id,
                            childId: r.childClientId,
                            hostelName: r.hostelName,
                            hostelType: r.hostelType,
                            city: r.city,
                            state: r.state,
                            managerName: r.ownerFullName,
                            managerPhone: r.ownerPhone,
                            status: r.active === false ? 'INACTIVE' : 'ACTIVE',
                            createdAt: r.createdAt
                        })),
                        totalElements: total,
                        totalPages: res?.data?.totalPages ?? (size > 0 ? Math.ceil(total / size) : 1),
                        currentPage: res?.data?.page ?? page
                    } : null
                };
            }),
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Handle HTTP errors
     */
    private handleError(error: HttpErrorResponse): Observable<never> {
        let errorMessage = 'An unexpected error occurred. Please try again.';

        if (error.status === 0) {
            errorMessage = 'Unable to connect to the server. Please check your internet connection.';
        } else if (error.status === 400) {
            errorMessage = error.error?.message || 'Invalid request. Please check your input.';
        } else if (error.status === 401) {
            errorMessage = 'Session expired. Please login again.';
        } else if (error.status === 403) {
            errorMessage = 'Access denied. You do not have permission to perform this action.';
        } else if (error.status === 409) {
            errorMessage = error.error?.message || 'Branch already exists.';
        } else if (error.status >= 500) {
            errorMessage = 'Server error. Please try again later.';
        } else if (error.error?.message) {
            errorMessage = error.error.message;
        }

        console.error('Branch Service Error:', error);
        return throwError(() => new Error(errorMessage));
    }
}
