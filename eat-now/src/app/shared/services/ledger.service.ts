import { Injectable } from '@angular/core';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { Observable } from 'rxjs';
import { LedgerListResponse, LedgerResponse } from '../models/ledger.model';

@Injectable({
    providedIn: 'root'
})
export class LedgerService {

    constructor(private apiService: ApiService) { }

    getLedgerAll(page: number = 0, size: number = 10, silent = false): Observable<LedgerListResponse> {
        const payload = {
            requestObject: {
                page: page,
                size: size
            },
            preference: 'YOURS'
        };
        return this.apiService.doPost(APIPath.TENANT_FEE_LEDGER_GET_ALL, payload, silent);
    }

    /** Fee Ledger list: every bill but deposits; the server searches (name, room, status, date) and pages all rows. */
    searchBills(q: string, page: number, size: number): Observable<LedgerListResponse> {
        const payload = {
            requestObject: { billsOnly: true, q, page, size },
            preference: 'YOURS'
        };
        return this.apiService.doPost(APIPath.TENANT_FEE_LEDGER_SEARCH, payload);
    }

    getLedgerById(id: string): Observable<LedgerResponse> {
        const payload = {
            requestObject: {
                id: id
            }
        };
        return this.apiService.doPost(APIPath.TENANT_FEE_LEDGER_INQUIRY, payload);
    }

    searchLedgers(tenantId?: string, status?: string, page: number = 0, size: number = 10): Observable<LedgerListResponse> {
        const payload = {
            requestObject: {
                tenantId: tenantId,
                status: status,
                page: page,
                size: size
            },
            preference: 'YOURS'
        };
        return this.apiService.doPost(APIPath.TENANT_FEE_LEDGER_SEARCH, payload);
    }

    updateLedger(id: string, payingAmount: number, details?: any): Observable<LedgerResponse> {
        const payload = {
            requestObject: {
                id: id,
                payingAmount: payingAmount,
                paymentMethod: details?.paymentMethod,
                transactionId: details?.transactionId,
                remarks: details?.remarks
            }
        };
        return this.apiService.doPost(APIPath.TENANT_FEE_LEDGER_UPDATE, payload);
    }
}
