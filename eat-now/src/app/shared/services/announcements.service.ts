import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.model';
import {
  Announcement,
  AnnouncementDashboard,
  AnnouncementFilter,
  AnnouncementAudienceType,
  AnnouncementChannel,
  AnnouncementPriority
} from '../../common-library/model';

export interface CreateAnnouncementRequest {
  title: string;
  message: string;
  priority: AnnouncementPriority;
  audienceType: AnnouncementAudienceType;
  audienceRoomIds?: string[];
  audienceFloorIds?: string[];
  channels: AnnouncementChannel[];
  pushEnabled: boolean;
  startDate?: string;
  endDate?: string;
  scheduledSends?: { scheduleId?: string; scheduledAt: string }[];
}

export type UpdateAnnouncementRequest = Partial<CreateAnnouncementRequest> & { id: string };

/**
 * Announcements Service
 * Handles API integrations for tenant announcements (Create, Update, Get All, Search, Inquiry, Cancel, Dashboard)
 */
@Injectable({
  providedIn: 'root'
})
export class AnnouncementsService {

  constructor(
    private apiService: ApiService,
    private preferenceService: PreferenceService
  ) { }

  createAnnouncement(data: CreateAnnouncementRequest): Observable<ApiResponse<Announcement>> {
    const payload = {
      preference: this.preferenceService.getPreferenceValue(),
      requestObject: { ...data }
    };
    return this.apiService.doPost<ApiResponse<Announcement>>(APIPath.ANNOUNCEMENT_CREATE, payload);
  }

  updateAnnouncement(data: UpdateAnnouncementRequest): Observable<ApiResponse<Announcement>> {
    const payload = {
      requestObject: { ...data }
    };
    return this.apiService.doPost<ApiResponse<Announcement>>(APIPath.ANNOUNCEMENT_UPDATE, payload);
  }

  getAllAnnouncements(page: number, size: number, silent = false): Observable<ApiResponse<ApiPagingResponse<Announcement>>> {
    const payload = {
      preference: this.preferenceService.getPreferenceValue(),
      requestObject: { page, size }
    };
    return this.apiService.doPost<ApiResponse<ApiPagingResponse<Announcement>>>(APIPath.ANNOUNCEMENT_GET_ALL, payload, silent);
  }

  searchAnnouncements(filter: AnnouncementFilter & { page: number, size: number }): Observable<ApiResponse<ApiPagingResponse<Announcement>>> {
    const payload = {
      preference: this.preferenceService.getPreferenceValue(),
      requestObject: { ...filter }
    };
    return this.apiService.doPost<ApiResponse<ApiPagingResponse<Announcement>>>(APIPath.ANNOUNCEMENT_SEARCH, payload);
  }

  getAnnouncementById(id: string): Observable<ApiResponse<Announcement>> {
    const payload = { requestObject: { id } };
    return this.apiService.doPost<ApiResponse<Announcement>>(APIPath.ANNOUNCEMENT_INQUIRY, payload);
  }

  cancelAnnouncement(id: string): Observable<ApiResponse<Announcement>> {
    const payload = { requestObject: { id } };
    return this.apiService.doPost<ApiResponse<Announcement>>(APIPath.ANNOUNCEMENT_CANCEL, payload);
  }

  getDashboard(): Observable<ApiResponse<AnnouncementDashboard>> {
    return this.apiService.doPost<ApiResponse<AnnouncementDashboard>>(APIPath.ANNOUNCEMENT_DASHBOARD, {});
  }
}
