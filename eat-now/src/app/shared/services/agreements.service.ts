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
  /** The resident drew a signature; the picture is fetched with signature(). */
  hasSignature?: boolean;
  lastSentAt?: string | null;
  sendCount?: number;
}

export interface AgreementSummary { signed: number; pending: number; draft: number; expired: number; noAgreement: number; }

export interface BulkAgreement {
  /** Empty or missing = every active tenant. */
  tenantIds?: string[];
  startDate: string;
  endDate: string;
  lockInMonths: number;
  terms: string;
  send: boolean;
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

  /** One template for many tenants: rent and deposit come from each tenant, {{placeholders}} in the terms are filled per tenant. */
  bulkCreate(b: BulkAgreement): Observable<ApiResponse<{ created: number; skipped: number; sent: number }>> {
    return this.api.doPost<ApiResponse<{ created: number; skipped: number; sent: number }>>(APIPath.ZESTE_AGREEMENTS_BULK, { requestObject: b });
  }

  /** Send the chosen drafts to their tenants. */
  sendMany(ids: string[]): Observable<ApiResponse<{ sent: number; skipped: number }>> {
    return this.api.doPost<ApiResponse<{ sent: number; skipped: number }>>(APIPath.ZESTE_AGREEMENTS_SEND, { requestObject: { ids } });
  }

  /** Remind tenants who have not accepted yet (signed ones are never resent). */
  resend(ids: string[]): Observable<ApiResponse<{ resent: number; skipped: number }>> {
    return this.api.doPost<ApiResponse<{ resent: number; skipped: number }>>(APIPath.ZESTE_AGREEMENTS_RESEND, { requestObject: { ids } });
  }

  summary(): Observable<ApiResponse<AgreementSummary>> {
    return this.api.doPost<ApiResponse<AgreementSummary>>(APIPath.ZESTE_AGREEMENTS_SUMMARY, { requestObject: {} });
  }

  /** The signed-in resident's own agreements (sent, signed, expired). */
  myList(): Observable<ApiResponse<Agreement[]>> {
    return this.api.doPost<ApiResponse<Agreement[]>>(APIPath.ZESTE_AGREEMENTS_MY_LIST, { requestObject: {} });
  }

  /** The resident signs: the resident comes from the token, only the agreement id and the drawn signature (PNG data URL) are sent. */
  myAccept(id: string, signature: string): Observable<ApiResponse<Agreement>> {
    return this.api.doPost<ApiResponse<Agreement>>(APIPath.ZESTE_AGREEMENTS_MY_ACCEPT, { requestObject: { id, signature } });
  }

  /** One agreement's drawn signature (PNG data URL), for the owner to see. */
  signature(id: string): Observable<ApiResponse<{ signatureImage: string | null }>> {
    return this.api.doPost<ApiResponse<{ signatureImage: string | null }>>(APIPath.ZESTE_AGREEMENTS_SIGNATURE, { requestObject: { id } });
  }
}
