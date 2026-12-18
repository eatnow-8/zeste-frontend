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
  cgstAmount?: number;
  sgstAmount?: number;
  totalAmount: number;
  issuedOn: string;
  status?: 'ISSUED' | 'CANCELLED';
  cancelReason?: string | null;
  cancelledOn?: string | null;
  ledgerStatus?: string | null;
  sellerName?: string | null;
  sellerGstin?: string | null;
  sellerAddress?: string | null;
  sacCode?: string | null;
}

/** The supplier details printed on every invoice. */
export interface GstSettings {
  legalName?: string | null;
  gstin?: string | null;
  address?: string | null;
  sacCode?: string | null;
  defaultRatePercent?: number | null;
}

/** A tenant's rent bill for a month, ready to invoice. */
export interface GstCandidate {
  tenantId: string;
  tenantName: string;
  roomNumber?: string | null;
  baseAmount: number;
  ledgerStatus: string;
  paid: boolean;
  /** Set when a live invoice already exists. */
  invoiceNumber?: string | null;
}

export interface GstBulkResult { created: number; skipped: number; reasons: string[]; }

@Injectable({ providedIn: 'root' })
export class GstInvoicesService {
  private readonly api = inject(ApiService);

  list(month?: string): Observable<ApiResponse<GstInvoice[]>> {
    return this.api.doPost<ApiResponse<GstInvoice[]>>(APIPath.ZESTE_GST_INVOICES_LIST, { requestObject: { month: month || undefined } });
  }

  settings(): Observable<ApiResponse<GstSettings>> {
    return this.api.doPost<ApiResponse<GstSettings>>(APIPath.ZESTE_GST_SETTINGS_GET, { requestObject: {} });
  }

  saveSettings(s: GstSettings): Observable<ApiResponse<GstSettings>> {
    return this.api.doPost<ApiResponse<GstSettings>>(APIPath.ZESTE_GST_SETTINGS_SAVE, { requestObject: s });
  }

  candidates(month: string): Observable<ApiResponse<GstCandidate[]>> {
    return this.api.doPost<ApiResponse<GstCandidate[]>>(APIPath.ZESTE_GST_INVOICES_CANDIDATES, { requestObject: { month } });
  }

  /** Invoices the chosen tenants' rent (paidOnly false: the owner chose them knowingly). */
  generateMany(month: string, tenantIds: string[], gstRatePercent: number): Observable<ApiResponse<GstBulkResult>> {
    return this.api.doPost<ApiResponse<GstBulkResult>>(APIPath.ZESTE_GST_INVOICES_GENERATE_BULK,
      { requestObject: { month, tenantIds, gstRatePercent, paidOnly: false } });
  }

  cancel(id: string, reason: string): Observable<ApiResponse<GstInvoice>> {
    return this.api.doPost<ApiResponse<GstInvoice>>(APIPath.ZESTE_GST_INVOICES_CANCEL, { requestObject: { id, reason } });
  }
}
