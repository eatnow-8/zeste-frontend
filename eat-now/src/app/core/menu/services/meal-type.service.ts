import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { EncryptionService } from '../../../shared/services/encryption.service';
import { PreferenceService } from '../../../common-library/services/preference.service';

export interface MealType {
    id?: string;
    name: string;
    description: string;
    active?: boolean;
    clientId?: string;
    createdAt?: string;
    updatedAt?: string;
}

@Injectable({
    providedIn: 'root'
})
export class MealTypeService {

    constructor(
        private apiService: ApiService,
        private encryptionService: EncryptionService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Save a new meal type
     * @param mealType MealType data
     */
    saveMealType(mealType: Partial<MealType>): Observable<any> {
        const request = { requestObject: mealType };
        return this.apiService.doPost(APIPath.MEAL_TYPE_SAVE, request);
    }

    /**
     * Update an existing meal type
     * @param mealType MealType data with ID
     */
    updateMealType(mealType: Partial<MealType>): Observable<any> {
        const request = { requestObject: mealType };
        return this.apiService.doPost(APIPath.MEAL_TYPE_UPDATE, request);
    }

    /**
     * List all meal types with pagination
     * @param page Page number
     * @param size Page size
     */
    listMealType(page: number, size: number, silent = false): Observable<any> {
        const request = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.MEAL_TYPE_LIST, request, silent);
    }

    /**
     * Search meal types with filters and pagination
     * @param filters Search filters (name, active)
     * @param page Page number
     * @param size Page size
     */
    searchMealType(filters: any, page: number, size: number): Observable<any> {
        const request = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                filters,
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.MEAL_TYPE_SEARCH, request);
    }

    /**
     * Inquire details of a specific meal type
     * @param id Meal type ID
     */
    inquiryMealType(id: string): Observable<any> {
        const request = { requestObject: { id } };
        return this.apiService.doPost(APIPath.MEAL_TYPE_INQUIRY, request);
    }

    /**
     * Security Layer: Encrypt sensitive data if required
     * This is a placeholder for field-level encryption as per security standards
     */
    private securePayload(payload: any): any {
        // If backend supports encrypted payloads, we can use encryptionService here
        // For now, we follow the provided API specification
        return payload;
    }
}
