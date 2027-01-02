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
    const channelsPayload: AnnouncementChannel[] = [...(data.channels || [])];
    if (data.pushEnabled && !channelsPayload.includes('PUSH_NOTIFICATION')) {
      channelsPayload.push('PUSH_NOTIFICATION');
    }

    const requestObj: any = {
      title: data.title,
      message: data.message,
      priority: data.priority || 'URGENT',
      audienceType: data.audienceType || 'ALL_TENANTS',
      audienceRoomIds: data.audienceRoomIds || [],
      audienceFloorIds: data.audienceFloorIds || [],
      channels: channelsPayload,
      scheduledSends: data.scheduledSends || []
    };

    if (data.startDate) requestObj.startDate = data.startDate;
    if (data.endDate) requestObj.endDate = data.endDate;

    const payload = {
      preference: this.preferenceService.getPreferenceValue(),
      requestObject: requestObj
    };
    return this.apiService.doPost<ApiResponse<Announcement>>(APIPath.ANNOUNCEMENT_CREATE, payload);
  }

  updateAnnouncement(data: UpdateAnnouncementRequest): Observable<ApiResponse<Announcement>> {
    const requestObj: any = { ...data };
    if (data.channels || data.pushEnabled !== undefined) {
      const channelsPayload: AnnouncementChannel[] = [...(data.channels || [])];
      if (data.pushEnabled && !channelsPayload.includes('PUSH_NOTIFICATION')) {
        channelsPayload.push('PUSH_NOTIFICATION');
      }
      requestObj.channels = channelsPayload;
    }
    const payload = {
      preference: this.preferenceService.getPreferenceValue(),
      requestObject: requestObj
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

  markRead(id: string): Observable<ApiResponse<void>> {
    return this.apiService.doPost<ApiResponse<void>>(APIPath.ANNOUNCEMENT_MARK_READ, { requestObject: { id } }, true);
  }

  getDashboard(): Observable<ApiResponse<AnnouncementDashboard>> {
    return this.apiService.doPost<ApiResponse<AnnouncementDashboard>>(APIPath.ANNOUNCEMENT_DASHBOARD, {});
  }
}
