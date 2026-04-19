import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Amenity } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.model';

/**
 * Amenity Service
 * Handles API integrations for amenities management (Create, Update, Get All, Search)
 * 
 * Security:
 * - Uses ApiService which injects Bearer token from sessionStorage
 * - Follows requestObject standard for all payloads
 */
@Injectable({
    providedIn: 'root'
})
export class AmenityService {
    private amenitiesCache$: Observable<ApiResponse<ApiPagingResponse<Amenity>>> | null = null;

    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Returns all amenities for dropdown use.
     * Result is cached for the lifetime of the service (session-scoped).
     * Call clearAmenitiesCache() after any create/update/delete.
     */
    getAllAmenitiesForDropdown(): Observable<ApiResponse<ApiPagingResponse<Amenity>>> {
        if (!this.amenitiesCache$) {
            const payload = {
                preference: this.preferenceService.getPreferenceValue(),
                requestObject: { page: 0, size: 200 }
            };
            this.amenitiesCache$ = this.apiService
                .doPost<ApiResponse<ApiPagingResponse<Amenity>>>(APIPath.AMENITY_GET_ALL, payload)
                .pipe(shareReplay(1));
        }
        return this.amenitiesCache$;
    }

    /** Clears the cached amenities. Call after any mutation. */
    clearAmenitiesCache(): void {
        this.amenitiesCache$ = null;
    }

    /**
     * Create a new amenity
     * @param amenity - Amenity data (name)
     * @returns Observable of API response
     */
    createAmenity(amenity: Amenity): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                amenityName: amenity.amenityName
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.AMENITY_CREATE, payload);
    }

    /**
     * Update an existing amenity
     * @param amenity - Amenity data with ID and updated fields
     * @returns Observable of API response
     */
    updateAmenity(amenity: Amenity): Observable<ApiResponse<any>> {
        const payload = {
            requestObject: {
                id: amenity.id,
                amenityName: amenity.amenityName
            }
        };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.AMENITY_UPDATE, payload);
    }

    /**
     * Fetch all amenities with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getAllAmenities(page: number, size: number): Observable<ApiResponse<ApiPagingResponse<Amenity>>> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost<ApiResponse<ApiPagingResponse<Amenity>>>(APIPath.AMENITY_GET_ALL, payload);
    }

    /**
     * Search and Filter amenities
     * @param criteria - Search criteria (amenityName, page, size)
     * @returns Observable of API response
     */
    searchAmenities(criteria: { amenityName?: string, page: number, size: number }): Observable<ApiResponse<ApiPagingResponse<Amenity>>> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost<ApiResponse<ApiPagingResponse<Amenity>>>(APIPath.AMENITY_SEARCH, payload);
    }

    /**
     * Delete an amenity by ID
     * @param id Amenity ID
     * @returns Observable of API response
     */
    deleteAmenity(id: string): Observable<ApiResponse<any>> {
        const payload = { requestObject: { id } };
        return this.apiService.doPost<ApiResponse<any>>(APIPath.AMENITY_DELETE, payload);
    }
}
