import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

/** zestecore GstInvoice. Money is rupees. */
export interface GstInvoice {
  id: string;
  tenantId: string;
  tenantName: string;
  month: string;
  invoiceNumber: string;
  baseAmount: number;
  gstRatePercent: number;
  gstAmount: number;
  totalAmount: number;
  issuedOn: string;
}

@Injectable({ providedIn: 'root' })
export class GstInvoicesService {
  private readonly api = inject(ApiService);

  list(month?: string): Observable<ApiResponse<GstInvoice[]>> {
    return this.api.doPost<ApiResponse<GstInvoice[]>>(APIPath.ZESTE_GST_INVOICES_LIST, { requestObject: { month: month || undefined } });
  }

  generate(tenantId: string, month: string, gstRatePercent: number): Observable<ApiResponse<GstInvoice>> {
    return this.api.doPost<ApiResponse<GstInvoice>>(APIPath.ZESTE_GST_INVOICES_GENERATE, { requestObject: { tenantId, month, gstRatePercent } });
  }
}
