import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Complaint } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

/**
 * Complaint Service
 * Handles API integrations for complaints management (Create, Update, Inquiry, Get All, Search)
 */
@Injectable({
    providedIn: 'root'
})
export class ComplaintService {
    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Create a new complaint
     * @param data - Complaint data (complaintTypeId, description, priority)
     * @returns Observable of API response
     */
    createComplaint(data: any): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                complaintTypeId: data.complaintTypeId,
                description: data.description,
                priority: data.priority,
                bedId: data.bedId // If raised internally for specific bed
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_CREATE, payload);
    }

    /**
     * Update an existing complaint
     * @param data - Complaint update data (id, status, actionTaken)
     * @returns Observable of API response
     */
    updateComplaint(data: any): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                id: data.id,
                status: data.status,
                actionTaken: data.actionTaken
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_UPDATE, payload);
    }

    /**
     * Fetch all complaints with pagination
     * @param page - Page number (0-indexed)
     * @param size - Records per page
     * @returns Observable of API response
     */
    getComplaints(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_GET_ALL, payload);
    }

    /**
     * Fetch a single complaint by ID
     * @param id - Complaint ID
     * @returns Observable of API response
     */
    getComplaintById(id: string): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                id
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_INQUIRY, payload);
    }

    /**
     * Search complaints with filters and pagination
     * @param filter - Search filter (status, page, size)
     * @returns Observable of API response
     */
    searchComplaints(filter: any): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                ...filter
            }
        };
        return this.apiService.doPost(APIPath.COMPLAINT_SEARCH, payload);
    }
}
