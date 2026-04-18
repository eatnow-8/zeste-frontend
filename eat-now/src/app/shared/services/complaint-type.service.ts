import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ComplaintType } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

/**
 * Complaint Type Service
 * Handles API integrations for complaint types management (Create, Update, Get All, Inquiry)
 */
@Injectable({
    providedIn: 'root'
})
export class ComplaintTypeService {
    private complaintTypesCache$: Observable<any> | null = null;

    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Returns all complaint types for dropdown use.
     * Result is cached for the lifetime of the service (session-scoped).
     * Call clearComplaintTypesCache() after any create/update/delete.
     */
    getAllComplaintTypesForDropdown(): Observable<any> {
        if (!this.complaintTypesCache$) {
            const payload = {
                preference: this.preferenceService.getPreferenceValue(),
                requestObject: { page: 0, size: 200 }
            };
            this.complaintTypesCache$ = this.apiService
                .doPost(APIPath.COMPLAINT_TYPE_GET_ALL, payload)
                .pipe(shareReplay(1));
        }
        return this.complaintTypesCache$;
    }

    /** Clears the cached complaint types. Call after any mutation. */
    clearComplaintTypesCache(): void {
        this.complaintTypesCache$ = null;
    }

    /**
     * Create a new complaint type
     * @param data - ComplaintType data
     * @returns Observable of API response
     */
    createComplaintType(data: ComplaintType): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                name: data.name,
                description: data.description
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_TYPE_CREATE, payload);
    }

    /**
     * Update an existing complaint type
     * @param data - ComplaintType data with ID
     * @returns Observable of API response
     */
    updateComplaintType(data: ComplaintType): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                id: data.id,
                name: data.name,
                description: data.description
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_TYPE_UPDATE, payload);
    }

    /**
     * Fetch all complaint types with pagination
     * @param page - Page number (0-indexed)
     * @param size - records per page
     * @returns Observable of API response
     */
    getAllComplaintTypes(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_TYPE_GET_ALL, payload);
    }

    /**
     * Fetch a single complaint type by ID
     * @param id - Complaint type ID
     * @returns Observable of API response
     */
    getComplaintTypeById(id: string): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                id
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_TYPE_INQUIRY, payload);
    }
    /**
     * Search complaint types
     * @param criteria - Search criteria (name, page, size)
     * @returns Observable of API response
     */
    searchComplaintTypes(criteria: { name?: string, page: number, size: number }): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.COMPLAINT_TYPE_SEARCH, payload);
    }

    /**
     * Delete a complaint type by ID
     * @param id Complaint type ID
     * @returns Observable of API response
     */
    deleteComplaintType(id: string): Observable<any> {
        const payload = { requestObject: { id } };
        return this.apiService.doPost(APIPath.COMPLAINT_TYPE_DELETE, payload);
    }
}
