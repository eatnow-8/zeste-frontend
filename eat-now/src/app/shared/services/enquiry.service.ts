import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type EnquiryStatus = 'NEW' | 'SITE_VISIT' | 'WAITLIST' | 'CONVERTED' | 'LOST';

/** A lead (zestecore EnquiryServiceImpl). */
export interface Enquiry {
  id?: string;
  name: string;
  phone: string;
  interestedIn?: string | null;
  source?: string | null;
  status: EnquiryStatus;
  visitDate?: string | null;
  notes?: string | null;
}

@Injectable({ providedIn: 'root' })
export class EnquiryService {
  private readonly api = inject(ApiService);

  list(status?: EnquiryStatus | ''): Observable<ApiResponse<Enquiry[]>> {
    return this.api.doPost<ApiResponse<Enquiry[]>>(APIPath.ZESTE_ENQUIRIES_LIST, { requestObject: { status: status || undefined } });
  }

  save(enquiry: Enquiry): Observable<ApiResponse<Enquiry>> {
    return this.api.doPost<ApiResponse<Enquiry>>(APIPath.ZESTE_ENQUIRIES_SAVE, { requestObject: enquiry });
  }
}
