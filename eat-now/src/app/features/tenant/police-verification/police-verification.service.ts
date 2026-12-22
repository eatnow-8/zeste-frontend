import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../../common-library/api-enum';
import { ApiResponse } from '../../../common-library/models/api-response.model';
import { PoliceStatus } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { PreferenceService } from '../../../common-library/services/preference.service';

export interface PoliceRow {
  id: string;
  clientId: string;
  childClientId: string | null;
  fullName: string;
  phone: string;
  roomNumber: string | null;
  checkInDate: string;
  active: boolean;
  nationality: string | null;
  status: PoliceStatus;
  referenceNumber: string | null;
  submittedOn: string | null;
  ackPath: string | null;
  canPrint: boolean;
}

export interface PoliceList {
  records: PoliceRow[];
  totalCount: number;
  counts: Record<PoliceStatus, number>;
}

export interface PoliceUpdate {
  ids: string[];
  status: PoliceStatus;
  referenceNumber?: string;
  submittedOn: string | null;
  ackPath?: string;
}

@Injectable({ providedIn: 'root' })
export class PoliceVerificationService {
  private readonly api = inject(ApiService);
  private readonly preference = inject(PreferenceService);

  list(filter: {
    status: PoliceStatus;
    search: string;
    includePast: boolean;
    page: number;
    size: number;
  }): Observable<ApiResponse<PoliceList>> {
    return this.api.doPost<ApiResponse<PoliceList>>(APIPath.POLICE_VERIFICATION_LIST, {
      requestObject: filter,
      preference: this.preference.getPreferenceValue()
    });
  }

  update(requestObject: PoliceUpdate): Observable<ApiResponse<null>> {
    return this.api.doPost<ApiResponse<null>>(APIPath.POLICE_VERIFICATION_UPDATE, { requestObject });
  }
}
