import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { TokenService } from './token.service';
import {
    BranchOnboardingRequest,
    BranchOnboardingResponse,
    UpdateClientConfigRequest,
    ClientConfigResponse,
    GetAllBranchesRequest,
    GetAllBranchesResponse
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
     * Create HTTP headers with authorization and client ID
     */
    private createHttpHeaders(): HttpHeaders {
        let headers = new HttpHeaders({
            'Content-Type': 'application/json; charset=utf-8'
        });

        const token = this.tokenService.getAccessToken();
        if (token) {
            headers = headers.set('Authorization', `Bearer ${token}`);
        }

        const clientId = this.tokenService.getClientId();
        if (clientId) {
            headers = headers.set('X-CLIENT-ID', clientId);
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
     * Get all branches for a parent client
     * @param parentClientId - Parent client identifier
     * @param page - Page number
     * @param size - Page size
     */
    getAllBranches(parentClientId: string, page: number, size: number): Observable<GetAllBranchesResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}/zestecore/branches/all`;

        const request: GetAllBranchesRequest = {
            requestObject: {
                parentClientId: parentClientId,
                page: page,
                size: size
            }
        };

        this.loadingSubject.next(true);

        return this.http.post<GetAllBranchesResponse>(apiUrl, request, {
            headers: this.createHttpHeaders()
        }).pipe(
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
