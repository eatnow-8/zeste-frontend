import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Tenant } from '../../common-library/model';
import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.models';
import { PreferenceService } from '../../common-library/services/preference.service';

/**
 * Tenant Service
 * Handles API integrations for tenant management (Create, Update, List, Inquiry, Search)
 * 
 * Security:
 * - Uses ApiService which injects Bearer token and X-CLIENT-ID
 * - Follows requestObject standard for all payloads
 */
@Injectable({
    providedIn: 'root'
})
export class TenantService {
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Onboard a new tenant
     * @param tenant - Tenant data
     * @returns Observable of API response
     */
    createTenant(tenant: Partial<Tenant>): Observable<ApiResponse> {
        const payload = {
            requestObject: tenant
        };
        return this.apiService.doPost(APIPath.TENANT_CREATE, payload);
    }

    /**
     * Update tenant details
     * @param tenant - Updated tenant data (must include id)
     * @returns Observable of API response
     */
    updateTenant(tenant: Omit<Partial<Tenant>, 'status'> & { id: string; status?: string }): Observable<ApiResponse> {
        const payload = {
            requestObject: tenant
        };
        return this.apiService.doPost(APIPath.TENANT_UPDATE, payload);
    }

    /** Removes an entry made by mistake; the server refuses once money has been received. */
    deleteTenant(id: string): Observable<ApiResponse> {
        return this.apiService.doPost(APIPath.TENANT_DELETE, { requestObject: { id } });
    }

    /** Hostel-wide tile numbers, independent of the page and search on screen. */
    getSummary(): Observable<ApiResponse<TenantSummary>> {
        return this.apiService.doPost(APIPath.TENANT_SUMMARY, {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {}
        }, true);
    }

    /**
     * Fetch tenants with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getTenants(page: number, size: number, search?: string): Observable<ApiPagingResponse<Tenant>> {
        const query = search?.trim();
        // /tenants/list maps the body strictly to SearchRequest {filters, page, size}: an unknown
        // "searchText" is rejected. Text search goes through /tenants/search on fullName.
        if (query) {
            return this.searchTenants({ fullName: query }, page, size);
        }
        const requestObject: any = {
            page,
            size
        };

        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject
        };
        return this.apiService.doPost(APIPath.TENANT_LIST, payload);
    }

    /**
     * Get tenant details by ID
     * @param id - Tenant ID
     * @returns Observable of API response
     */
    getTenantById(id: string): Observable<ApiResponse<Tenant>> {
        const payload = {
            requestObject: {
                id
            }
        };
        return this.apiService.doPost(APIPath.TENANT_INQUIRY, payload);
    }

    /**
     * Search and Filter tenants
     * @param filters - Search filters (veg, stayType, etc.)
     * @param page - Page number
     * @param size - Page size
     * @returns Observable of API response
     */
    searchTenants(filters: any, page: number, size: number): Observable<ApiPagingResponse<Tenant>> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                filters,
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.TENANT_SEARCH, payload);
    }

    /**
     * Logged-in resident's own profile (POST /tenants/profile, identity from the JWT). The backend
     * returns the TenantProfileResponse object directly, not wrapped in {success, data}.
     */
    getMyProfile(silent = true): Observable<TenantProfile> {
        return this.apiService.doPost<TenantProfile>(APIPath.TENANT_PROFILE, { requestObject: {} }, silent);
    }
}

export interface TenantSummary { total: number; paid: number; overdue: number; checkingOut: number;
  /** Why no more residents fit the plan (absent while there is room). */
  planFull?: string; }

/** zestecore dto TenantProfileResponse. */
export interface TenantProfile {
    tenantId: string;
    clientId?: string;
    childClientId?: string;
    hostelName?: string | null;
    hostelCity?: string | null;
    fullName?: string;
    email?: string;
    phone?: string;
    occupation?: string;
    address?: string;
    stayDetails?: {
        stayType?: string;
        checkInDate?: string;
        checkOutDate?: string | null;
        expectedCheckOutDate?: string | null;
        noticeGivenOn?: string | null;
        noticePeriodDays?: number | null;
        rentAmount?: number;
        securityDeposit?: number;
        paymentDueDate?: string;
        paymentMode?: string;
    } | null;
    roomDetails?: {
        floorName?: string;
        roomNumber?: string;
        roomTypeName?: string;
        totalBeds?: number;
        monthlyRent?: number;
        securityDeposit?: number;
        amenities?: string[];
        description?: string;
    } | null;
    bedDetails?: { bedNumber?: number; status?: string } | null;
}
