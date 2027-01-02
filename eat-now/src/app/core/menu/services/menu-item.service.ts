import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { PreferenceService } from '../../../common-library/services/preference.service';

/** zestecore MenuItemRequest. There is no delete endpoint; `available: false` keeps an item off new menus. */
export interface MenuItemRequest {
    id?: string;
    mealTypeId?: string;
    itemNameEn?: string;
    descriptionEn?: string;
    itemType?: 'VEG' | 'NON_VEG' | 'EGG';
    imageUrl?: string;
    available?: boolean;
}

/** Copy only the fields the backend DTO declares. */
function toMenuItemDto(menuItem: Partial<MenuItemRequest>): MenuItemRequest {
    const dto: MenuItemRequest = {};
    if (menuItem.id !== undefined) dto.id = menuItem.id;
    if (menuItem.mealTypeId !== undefined) dto.mealTypeId = menuItem.mealTypeId;
    if (menuItem.itemNameEn !== undefined) dto.itemNameEn = menuItem.itemNameEn;
    if (menuItem.descriptionEn !== undefined) dto.descriptionEn = menuItem.descriptionEn;
    if (menuItem.itemType !== undefined) dto.itemType = menuItem.itemType;
    if (menuItem.imageUrl !== undefined) dto.imageUrl = menuItem.imageUrl;
    if (menuItem.available !== undefined) dto.available = menuItem.available;
    return dto;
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
        const request = { requestObject: toMenuItemDto(menuItem) };
        return this.apiService.doPost(APIPath.MENU_ITEM_SAVE, request);
    }

    /**
     * Update an existing menu item (name, description, meal type, type, image only)
     * @param menuItem MenuItem data with ID
     */
    updateMenuItem(menuItem: Partial<MenuItemRequest>): Observable<any> {
        const request = { requestObject: toMenuItemDto(menuItem) };
        return this.apiService.doPost(APIPath.MENU_ITEM_UPDATE, request);
    }

    /**
     * List menu items with pagination. /menuitem/list takes only page/size, so a search term
     * goes to /menuitem/search as a contains-match on the item name.
     * @param page Page number
     * @param size Page size
     * @param search Optional search term
     */
    listMenuItem(page: number, size: number, search?: string): Observable<any> {
        const query = search?.trim();
        const preference = this.preferenceService.getPreferenceValue();

        if (query) {
            return this.apiService.doPost(APIPath.MENU_ITEM_SEARCH, {
                preference,
                requestObject: { filters: { itemNameEn: query }, page, size }
            });
        }

        return this.apiService.doPost(APIPath.MENU_ITEM_LIST, {
            preference,
            requestObject: { page, size }
        });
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
