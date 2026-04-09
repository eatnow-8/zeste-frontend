import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { PreferenceService } from '../../../common-library/services/preference.service';

export interface MenuItemRequest {
    id?: string;
    mealTypeId?: string;
    itemNameEn?: string;
    descriptionEn?: string;
    itemType?: 'VEG' | 'NON_VEG' | 'EGG';
    imageUrl?: string;
    active?: boolean;
    available?: boolean;
}

@Injectable({
    providedIn: 'root'
})
export class MenuItemService {

    constructor(
        private apiService: ApiService,
        private preferenceService: PreferenceService
    ) { }

    /**
     * Save a new menu item
     * @param menuItem MenuItem data
     */
    saveMenuItem(menuItem: MenuItemRequest): Observable<any> {
        const request = { requestObject: menuItem };
        return this.apiService.doPost(APIPath.MENU_ITEM_SAVE, request);
    }

    /**
     * Update an existing menu item
     * @param menuItem MenuItem data with ID
     */
    updateMenuItem(menuItem: Partial<MenuItemRequest>): Observable<any> {
        // According to API contract, 'available' should not be sent in update payload
        const { available, ...updateData } = menuItem;
        const request = { requestObject: updateData };
        return this.apiService.doPost(APIPath.MENU_ITEM_UPDATE, request);
    }

    /**
     * List all menu items with pagination and searching
     * @param page Page number
     * @param size Page size
     * @param searchText Optional search term
     */
    listMenuItem(page: number, size: number, search?: string): Observable<any> {
        const query = search?.trim();
        const requestObject: any = {
            page,
            size
        };

        if (query) {
            requestObject.searchText = query;
        }

        const request = {
            preference: this.preferenceService.getPreferenceValue(),
            requestObject
        };
        return this.apiService.doPost(APIPath.MENU_ITEM_LIST, request);
    }

    /**
     * Inquire details of a specific menu item
     * @param id Menu item ID
     */
    inquiryMenuItem(id: string): Observable<any> {
        const request = { requestObject: { id } };
        return this.apiService.doPost(APIPath.MENU_ITEM_INQUIRY, request);
    }
}
