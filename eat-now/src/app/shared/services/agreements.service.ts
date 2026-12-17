import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type AgreementStatus = 'DRAFT' | 'SENT' | 'SIGNED' | 'EXPIRED';

/** zestecore RentAgreement. Dates are yyyy-MM-dd, money is rupees. */
export interface Agreement {
  id?: string;
  tenantId: string;
  tenantName?: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  deposit: number;
  lockInMonths: number;
  terms?: string;
  status: AgreementStatus;
  signedOn?: string | null;
  signedBy?: string | null;
  acceptedAt?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AgreementsService {
  private readonly api = inject(ApiService);

  list(status?: string): Observable<ApiResponse<Agreement[]>> {
    return this.api.doPost<ApiResponse<Agreement[]>>(APIPath.ZESTE_AGREEMENTS_LIST, { requestObject: { status: status || undefined } });
  }

  save(a: Agreement): Observable<ApiResponse<Agreement>> {
    return this.api.doPost<ApiResponse<Agreement>>(APIPath.ZESTE_AGREEMENTS_SAVE, { requestObject: a });
  }

  /** The signed-in resident's own agreements (sent, signed, expired). */
  myList(): Observable<ApiResponse<Agreement[]>> {
    return this.api.doPost<ApiResponse<Agreement[]>>(APIPath.ZESTE_AGREEMENTS_MY_LIST, { requestObject: {} });
  }

  /** Click-to-accept: the resident is taken from the token, only the agreement id is sent. */
  myAccept(id: string): Observable<ApiResponse<Agreement>> {
    return this.api.doPost<ApiResponse<Agreement>>(APIPath.ZESTE_AGREEMENTS_MY_ACCEPT, { requestObject: { id } });
  }
}
