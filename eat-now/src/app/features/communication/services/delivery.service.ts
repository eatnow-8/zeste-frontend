import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { toPage, unwrapComm } from './comm-response.util';
import { CommPage } from './webhook.models';
import { DeliverySearchRequest, MessageDelivery } from './delivery.models';

/** Message delivery log (emails, SMS, WhatsApp, in-app). Plain JSON body. */
@Injectable({ providedIn: 'root' })
export class DeliveryService {

    /** Server cap for search pages. */
    static readonly MAX_PAGE_SIZE = 50;

    constructor(private api: ApiService) { }

    search(req: DeliverySearchRequest): Observable<CommPage<MessageDelivery>> {
        const size = Math.min(Math.max(1, req.size), DeliveryService.MAX_PAGE_SIZE);
        const body: Record<string, unknown> = { page: Math.max(0, req.page), size };
        // Only send filters that are set; blank strings would narrow the search to nothing.
        (['channel', 'status', 'templateCode', 'recipient', 'commandId', 'from', 'to'] as const).forEach(k => {
            const v = req[k];
            if (typeof v === 'string' && v.trim()) body[k] = v.trim();
        });
        return this.api.doPost(APIPath.COMM_DELIVERIES_SEARCH, body).pipe(
            switchMap(res => unwrapComm<unknown>(res)),
            map(res => toPage<MessageDelivery>(res, req.page, size))
        );
    }
}
