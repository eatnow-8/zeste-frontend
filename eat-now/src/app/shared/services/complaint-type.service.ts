import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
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
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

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
}
