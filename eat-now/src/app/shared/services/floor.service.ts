import { Injectable } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { Floor } from '../../common-library/model';
import { PreferenceService } from '../../common-library/services/preference.service';

@Injectable({
    providedIn: 'root'
})
export class FloorService {
    private floorsCache$: Observable<any> | null = null;

    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Returns all floors for dropdown use.
     * Result is cached for the lifetime of the service (session-scoped).
     * Call clearFloorsCache() after any create/update/delete.
     */
    getAllFloorsForDropdown(): Observable<any> {
        if (!this.floorsCache$) {
            const payload = {
                preference: this.preferenceService.getPreferenceValue(),
                requestObject: { page: 0, size: 200 }
            };
            this.floorsCache$ = this.apiService
                .doPost(APIPath.GETALL_FLOOR, payload)
                .pipe(shareReplay(1));
        }
        return this.floorsCache$;
    }

    /** Clears the cached floors. Call after any mutation. */
    clearFloorsCache(): void {
        this.floorsCache$ = null;
    }

    /**
     * Create a new floor
     * @param floor Floor data
     * @returns Observable of the response
     */
    createFloor(floor: Floor): Observable<any> {
        const payload = {
            requestObject: {
                floorName: floor.floorName,
                description: floor.description
            }
        };
        return this.apiService.doPost(APIPath.CREATE_FLOOR, payload);
    }

    /**
     * Update an existing floor
     * @param floor Floor data with ID
     * @returns Observable of the response
     */
    updateFloor(floor: Floor): Observable<any> {
        const payload = {
            requestObject: {
                id: floor.id,
                floorName: floor.floorName,
                description: floor.description
            }
        };
        return this.apiService.doPost(APIPath.UPDATE_FLOOR, payload);
    }

    /**
     * Fetch all floors with pagination
     * @param page Page number (0-indexed)
     * @param size Number of records per page
     * @returns Observable of the response containing records and metadata
     */
    getFloors(page: number, size: number): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: {
                page,
                size
            }
        };
        return this.apiService.doPost(APIPath.GETALL_FLOOR, payload);
    }

    /**
     * Search floors
     * @param criteria Search criteria
     * @returns Observable of the response
     */
    searchFloors(criteria: { floorName?: string, page: number, size: number }): Observable<any> {
        const payload = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject: criteria
        };
        return this.apiService.doPost(APIPath.SEARCH_FLOOR, payload);
    }

    /**
     * Delete a floor by ID
     * @param id Floor ID
     * @returns Observable of the response
     */
    deleteFloor(id: string): Observable<any> {
        const payload = { requestObject: { id } };
        return this.apiService.doPost(APIPath.DELETE_FLOOR, payload);
    }
}
