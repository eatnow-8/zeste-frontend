import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, tap, finalize } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { TokenService } from '../../../common-library/services/token.service';
import { PreferenceService, PreferenceType } from '../../../common-library/services/preference.service';
import { APIPath } from '../../../common-library/api-enum';
import {
    ClientOnboardingRequest,
    ClientOnboardingResponse,
    FileUploadResponse,
    GetAllOnboardingRequest,
    GetAllOnboardingResponse,
    ClientOnboardingUpdateRequest,
    ClientOnboardingInquiryRequest,
    ClientOnboardingSingleResponse
} from '../models/onboarding.models';

/**
 * Client Onboarding Service
 * Handles all API calls related to client/hostel onboarding
 * 
 * Security Features:
 * - Bearer token authentication
 * - Custom X-CLIENT-ID header for onboarding
 * - Secure HTTP headers configuration
 * - Centralized error handling
 */
@Injectable({
    providedIn: 'root'
})
export class ClientOnboardingService {

    // Loading state for UI feedback
    private loadingSubject = new BehaviorSubject<boolean>(false);
    public loading$ = this.loadingSubject.asObservable();

    // Default client ID for onboarding (before user gets their own client ID)
    private readonly ONBOARDING_CLIENT_ID = 'zeste07as';

    constructor(
        private http: HttpClient,
        private tokenService: TokenService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Get the Zeste Core API base URL from environment
     */
    private getZesteApiBaseUrl(): string {
        return environment.zesteApiBaseUrl;
    }

    /**
     * Create HTTP headers for onboarding API requests
     * Only includes Bearer token
     */
    private createHttpHeaders(): HttpHeaders {
        let headers = new HttpHeaders({
            'Content-Type': 'application/json; charset=utf-8'
        });

        // Add Bearer token if available
        const token = this.tokenService.getAccessToken();
        if (token) {
            headers = headers.set('Authorization', `Bearer ${token}`);
        }

        // Add Client ID if available
        const clientId = this.tokenService.getClientId();
        if (clientId) {
            headers = headers.set('X-CLIENT-ID', clientId);
        }

        return headers;
    }

    /**
     * Create HTTP headers for file upload
     * Note: Don't set Content-Type for FormData, let browser set it with boundary
     */
    private createFileUploadHeaders(): HttpHeaders {
        let headers = new HttpHeaders();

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
     * Submit client onboarding form
     * Creates a new hostel/client registration
     * 
     * @param onboardingData - Client onboarding request data
     * @returns Observable with onboarding response
     */
    submitOnboarding(onboardingData: ClientOnboardingRequest): Observable<ClientOnboardingResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_CREATE}`;

        this.loadingSubject.next(true);

        return this.http.post<ClientOnboardingResponse>(apiUrl, onboardingData, {
            headers: this.createHttpHeaders()
        }).pipe(
            tap(response => {
                if (response.success && response.data) {
                    const data = response.data;

                    // Store the new client ID
                    if (data.clientId) {
                        this.tokenService.setClientId(data.clientId);
                    }

                    // Handle auto-login if token is returned
                    if (data.token) {
                        this.tokenService.setAccessToken(data.token);

                        // Set force password change flag if present
                        if (data.forcePasswordChange !== undefined) {
                            this.tokenService.setForcePasswordChange(data.forcePasswordChange);
                        }

                        // Create basic user session from token
                        const payload = this.tokenService.decodeTokenPayload(data.token);
                        if (payload) {
                            this.tokenService.setUserSession({
                                username: payload.sub,
                                token: data.token,
                                roles: payload.roles || [],
                                clientId: data.clientId || payload.clientId,
                                issuedAt: new Date(payload.iat * 1000),
                                expiresAt: new Date(payload.exp * 1000),
                                forcePasswordChange: data.forcePasswordChange ?? false
                            });
                        }
                    }
                }
            }),
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Update client onboarding record
     * 
     * @param updateData - Update request data containing clientId and changed fields
     * @returns Observable with updated onboarding response
     */
    updateOnboarding(updateData: ClientOnboardingUpdateRequest): Observable<ClientOnboardingSingleResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_UPDATE}`;

        this.loadingSubject.next(true);

        return this.http.post<ClientOnboardingSingleResponse>(apiUrl, updateData, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Inquiry client onboarding by ID or Client ID
     * 
     * @param identifier - Object containing 'id' or 'clientId'
     * @returns Observable with single onboarding record
     */
    inquiryOnboarding(identifier: { id?: string; clientId?: string }): Observable<ClientOnboardingSingleResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_INQUIRY}`;

        const request: ClientOnboardingInquiryRequest = {
            requestObject: identifier
        };

        this.loadingSubject.next(true);

        return this.http.post<ClientOnboardingSingleResponse>(apiUrl, request, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Search onboarding records by filters
     * @param filters - Filter criteria (hostelName, hostelType, city, etc.)
     * @param page - Page number (0-indexed)
     * @param size - Number of records per page
     */
    searchOnboardings(filters: Record<string, any>, page: number, size: number): Observable<GetAllOnboardingResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_SEARCH}`;

        const requestBody = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: { filters, page, size }
        };

        this.loadingSubject.next(true);
        return this.http.post<GetAllOnboardingResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Get all onboarding records (paginated)
     *
     * @param request - Pagination request (page and size)
     * @returns Observable with paginated onboarding list
     */
    getAllOnboardings(request: { page: number, size: number }): Observable<GetAllOnboardingResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_GET_ALL}`;

        const requestBody: GetAllOnboardingRequest = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page: request.page,
                size: request.size
            }
        };

        this.loadingSubject.next(true);

        return this.http.post<GetAllOnboardingResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders() // Don't use client ID for listing
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Get the current user's own hostel (always preference=YOURS, page 0, size 5)
     * Used by the Hostel Details screen for Super Admin.
     */
    getMyOnboarding(): Observable<GetAllOnboardingResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_GET_ALL}`;

        const requestBody: GetAllOnboardingRequest = {
            preference: PreferenceType.YOURS,
            requestObject: { page: 0, size: 5 }
        };

        this.loadingSubject.next(true);

        return this.http.post<GetAllOnboardingResponse>(apiUrl, requestBody, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Upload hostel photos
     * 
     * @param files - Array of files to upload
     * @returns Observable with file upload response
     */
    uploadHostelPhotos(files: File[]): Observable<FileUploadResponse[]> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_UPLOAD_PHOTOS}`;

        const formData = new FormData();
        files.forEach((file, index) => {
            formData.append(`photos`, file, file.name);
        });

        this.loadingSubject.next(true);

        return this.http.post<FileUploadResponse[]>(apiUrl, formData, {
            headers: this.createFileUploadHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Upload FSSAI document
     * 
     * @param file - FSSAI document file
     * @returns Observable with file upload response
     */
    uploadFssaiDocument(file: File): Observable<FileUploadResponse> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.CLIENT_ONBOARDING_UPLOAD_DOCUMENT}`;

        const formData = new FormData();
        formData.append('document', file, file.name);
        formData.append('documentType', 'FSSAI');

        this.loadingSubject.next(true);

        return this.http.post<FileUploadResponse>(apiUrl, formData, {
            headers: this.createFileUploadHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Build the onboarding request object from form data
     * 
     * @param ownerData - Owner form data
     * @param hostelData - Hostel form data
     * @param licenseData - License form data
     * @param photoUrls - Array of uploaded photo URLs
     * @returns ClientOnboardingRequest
     */
    buildOnboardingRequest(
        ownerData: any,
        hostelData: any,
        licenseData: any,
        photoUrls: string[] = [],
        parentClientId?: string
    ): ClientOnboardingRequest {
        return {
            requestObject: {
                // Owner Details
                ownerFullName: ownerData.fullName,
                ownerEmail: ownerData.email,
                ownerPhone: ownerData.phone,
                aadharNumber: ownerData.aadharNumber?.replace(/\s/g, ''), // Remove spaces
                panNumber: ownerData.panNumber?.toUpperCase(),
 
                // Hostel Details
                hostelName: hostelData.hostelName,
                hostelType: hostelData.hostelType,
                addressLine1: hostelData.addressLine1,
                city: hostelData.city,
                state: hostelData.state,
                pincode: hostelData.pincode,
                hostelPhotos: photoUrls,

                // Branch
                doYouHaveBranch: !!hostelData.hasBranches,

                // Parent Account (for branches)
                parentClientId: parentClientId,

                // Property & License
                propertyOwnership: licenseData.propertyType,
                foodLicenseFssai: licenseData.hasFoodLicense ? licenseData.fssaiNumber : undefined,
 
                // Terms
                termsAndConditionsAccepted: licenseData.termsAccepted
            }
        };
    }

    /**
     * Send OTP for email verification
     * 
     * @param email - The email to send OTP to
     * @param purpose - The purpose of OTP (default: EMAIL_VERIFY)
     * @returns Observable with OTP send response
     */
    sendOtp(email: string, purpose: string = 'EMAIL_VERIFY'): Observable<any> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.OTP_SEND}`;
        const payload = {
            requestObject: {
                email: email,
                purpose: purpose
            }
        };

        this.loadingSubject.next(true);
        return this.http.post<any>(apiUrl, payload, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Validate OTP for email verification
     * 
     * @param email - The email that received the OTP
     * @param otp - The OTP received by the user
     * @param purpose - The purpose of OTP (default: EMAIL_VERIFY)
     * @returns Observable with OTP validation response
     */
    validateOtp(email: string, otp: string, purpose: string = 'EMAIL_VERIFY'): Observable<any> {
        const apiUrl = `${this.getZesteApiBaseUrl()}${APIPath.OTP_VALIDATE}`;
        const payload = {
            requestObject: {
                email: email,
                purpose: purpose,
                otp: otp
            }
        };

        this.loadingSubject.next(true);
        return this.http.post<any>(apiUrl, payload, {
            headers: this.createHttpHeaders()
        }).pipe(
            catchError(error => this.handleError(error)),
            finalize(() => this.loadingSubject.next(false))
        );
    }

    /**
     * Handle HTTP errors
     * @param error - HTTP error response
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
            errorMessage = 'Access denied. Please contact administrator.';
        } else if (error.status === 409) {
            errorMessage = error.error?.message || 'This hostel or email already exists.';
        } else if (error.status >= 500) {
            errorMessage = 'Server error. Please try again later.';
        } else if (error.error?.message) {
            errorMessage = error.error.message;
        }

        console.error('Client Onboarding Error:', error);
        return throwError(() => new Error(errorMessage));
    }
}
