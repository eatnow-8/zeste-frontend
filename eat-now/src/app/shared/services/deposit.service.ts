import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { DepositInfo, DepositLedger, DepositSettleRequest } from './deposit.models';

/**
 * Security deposits (zestecore /deposits/*). The deposit is a separate ledger from rent: it is paid
 * like rent (payments/initiate or payments/offline with the deposit ledger id) and settled once at
 * move-out with deposits/settle.
 */
@Injectable({ providedIn: 'root' })
export class DepositService {
  constructor(private apiService: ApiService) { }

  /**
   * POST /deposits/get {tenantId} -> {ledger, heldAmount, payments}.
   * Silent by default: a resident admitted before deposits were tracked has no deposit yet and the
   * backend answers with an error the screen turns into a "Create deposit record" prompt.
   */
  get(tenantId: string, silent = true): Observable<ApiResponse<DepositInfo>> {
    return this.apiService.doPost<ApiResponse<DepositInfo>>(APIPath.DEPOSIT_GET, { requestObject: { tenantId } }, silent);
  }

  /**
   * POST /deposits/create {tenantId, amount?}: deposit record for a resident onboarded before
   * deposits were tracked. Amount is optional when the resident already has a deposit amount.
   */
  create(tenantId: string, amount?: number | null): Observable<ApiResponse<DepositLedger>> {
    const requestObject: { tenantId: string; amount?: number } = { tenantId };
    if ((amount !== null && amount !== undefined) && amount > 0) {
      requestObject.amount = amount;
    }
    return this.apiService.doPost<ApiResponse<DepositLedger>>(APIPath.DEPOSIT_CREATE, { requestObject });
  }

  /**
   * POST /deposits/settle {tenantId, deductions[{reason, amount}], note?}. Refunds whatever is left
   * after the deductions and closes the deposit. Safe to retry with the same body if it failed
   * half-way: the backend continues where it stopped.
   */
  settle(request: DepositSettleRequest): Observable<ApiResponse<DepositLedger>> {
    const requestObject: DepositSettleRequest = {
      tenantId: request.tenantId,
      deductions: request.deductions.map(d => ({ reason: d.reason.trim(), amount: d.amount })),
      ...(request.note?.trim() ? { note: request.note.trim() } : {})
    };
    return this.apiService.doPost<ApiResponse<DepositLedger>>(APIPath.DEPOSIT_SETTLE, { requestObject });
  }
}
