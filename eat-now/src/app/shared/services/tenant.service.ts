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
    updateTenant(tenant: Partial<Tenant> & { id: string }): Observable<ApiResponse> {
        const payload = {
            requestObject: tenant
        };
        return this.apiService.doPost(APIPath.TENANT_UPDATE, payload);
    }

    /**
     * Fetch tenants with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getTenants(page: number, size: number, search?: string): Observable<ApiPagingResponse<Tenant>> {
        const query = search?.trim();
        const requestObject: any = {
            page,
            size
        };

        if (query) {
            requestObject.searchText = query;
        }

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
}
