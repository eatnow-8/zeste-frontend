import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Amenity } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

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
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Create a new amenity
     * @param amenity - Amenity data (name)
     * @returns Observable of API response
     */
    createAmenity(amenity: Amenity): Observable<any> {
        const payload = {
            requestObject: {
                amenityName: amenity.amenityName
            }
        };
        return this.apiService.doPost(APIPath.AMENITY_CREATE, payload);
    }

    /**
     * Update an existing amenity
     * @param amenity - Amenity data with ID and updated fields
     * @returns Observable of API response
     */
    updateAmenity(amenity: Amenity): Observable<any> {
        const payload = {
            requestObject: {
                id: amenity.id,
                amenityName: amenity.amenityName
            }
        };
        return this.apiService.doPost(APIPath.AMENITY_UPDATE, payload);
    }

    /**
     * Fetch all amenities with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getAllAmenities(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.AMENITY_GET_ALL, payload);
    }

    /**
     * Search and Filter amenities
     * @param criteria - Search criteria (amenityName, page, size)
     * @returns Observable of API response
     */
    searchAmenities(criteria: { amenityName?: string, page: number, size: number }): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.AMENITY_SEARCH, payload);
    }
}
