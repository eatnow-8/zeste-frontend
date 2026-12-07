import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { ApiService } from '../../../common-library/services/api.service';
import { APIPath } from '../../../common-library/api-enum';
import { toPage, unwrapComm } from './comm-response.util';
import {
    CommPage, CommResult, WebhookCreateRequest, WebhookDeliveriesQuery, WebhookDelivery,
    WebhookEndpoint, WebhookEventType, WebhookUpdateRequest, WebhookWithSecret
} from './webhook.models';

/** Wildcard event: subscribe to every event type. */
export const ALL_EVENTS = '*';

/**
 * Outbound webhooks (paid module WEBHOOKS). Plain JSON bodies, no requestObject envelope.
 * A 403 PLAN_UPGRADE_REQUIRED is announced globally by the interceptor; the observable errors.
 */
@Injectable({ providedIn: 'root' })
export class WebhookService {

    constructor(private api: ApiService) { }

    list(page = 0, size = 20): Observable<CommPage<WebhookEndpoint>> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_LIST, { page, size }).pipe(
            switchMap(res => unwrapComm<unknown>(res)),
            map(res => toPage<WebhookEndpoint>(res, page, size))
        );
    }

    /** Creates the endpoint. The answer carries the signing secret once: show it, never keep it. */
    create(body: WebhookCreateRequest): Observable<WebhookWithSecret> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_CREATE, body).pipe(
            switchMap(res => unwrapComm<Record<string, unknown>>(res)),
            map(res => this.splitSecret(res))
        );
    }

    update(body: WebhookUpdateRequest): Observable<WebhookEndpoint> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_UPDATE, body).pipe(
            switchMap(res => unwrapComm<WebhookEndpoint>(res))
        );
    }

    delete(id: string): Observable<unknown> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_DELETE, { id }).pipe(
            switchMap(res => unwrapComm<unknown>(res))
        );
    }

    /** Issues a new signing secret (the old one stops working). Returned once only. */
    rotateSecret(id: string): Observable<WebhookWithSecret> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_ROTATE_SECRET, { id }).pipe(
            switchMap(res => unwrapComm<Record<string, unknown>>(res)),
            map(res => this.splitSecret(res))
        );
    }

    /** Queues a sample event to the endpoint. */
    sendTest(id: string): Observable<CommResult> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_TEST, { id }).pipe(
            switchMap(res => unwrapComm<Record<string, unknown> | null>(res)),
            map(res => ({ success: true, message: (res && typeof res['message'] === 'string') ? res['message'] : undefined }))
        );
    }

    deliveries(query: WebhookDeliveriesQuery): Observable<CommPage<WebhookDelivery>> {
        const page = query.page ?? 0;
        const size = query.size ?? 20;
        const body: WebhookDeliveriesQuery = { page, size };
        if (query.endpointId) body.endpointId = query.endpointId;
        if (query.status) body.status = query.status;
        return this.api.doPost(APIPath.COMM_WEBHOOK_DELIVERIES, body).pipe(
            switchMap(res => unwrapComm<unknown>(res)),
            map(res => toPage<WebhookDelivery>(res, page, size))
        );
    }

    redeliver(deliveryId: string): Observable<WebhookDelivery> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_REDELIVER, { id: deliveryId }).pipe(
            switchMap(res => unwrapComm<WebhookDelivery>(res))
        );
    }

    /**
     * Event types for the checkboxes. The spec does not fix the answer shape, so accept a list of
     * strings, a list of objects ({type|code|name|eventType, label?, description?}), a wrapper
     * ({eventTypes|events|types|content|data: [...]}) or a map of code -> description.
     */
    eventTypes(): Observable<WebhookEventType[]> {
        return this.api.doPost(APIPath.COMM_WEBHOOK_EVENT_TYPES, {}).pipe(
            switchMap(res => unwrapComm<unknown>(res)),
            map(res => this.normaliseEventTypes(res))
        );
    }

    private normaliseEventTypes(res: unknown): WebhookEventType[] {
        let raw: unknown = res;
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
            const o = raw as Record<string, unknown>;
            const key = ['eventTypes', 'events', 'types', 'content', 'data'].find(k => Array.isArray(o[k]));
            if (key) {
                raw = o[key];
            } else {
                return Object.entries(o)
                    .filter(([k]) => k !== 'success' && k !== 'message')
                    .map(([code, v]) => ({ code, label: code, description: typeof v === 'string' ? v : undefined }));
            }
        }
        if (!Array.isArray(raw)) return [];
        const out: WebhookEventType[] = [];
        for (const item of raw) {
            if (typeof item === 'string') {
                out.push({ code: item, label: item });
            } else if (item && typeof item === 'object') {
                const o = item as Record<string, unknown>;
                const code = [o['type'], o['code'], o['eventType'], o['name'], o['key']].find(v => typeof v === 'string') as string | undefined;
                if (!code) continue;
                const label = (typeof o['label'] === 'string' && o['label']) || code;
                const description = typeof o['description'] === 'string' ? o['description'] : undefined;
                out.push({ code, label, description });
            }
        }
        return out.filter(e => e.code !== ALL_EVENTS);
    }

    /** Separate the one-time secret from the endpoint record (field name not fixed by the spec). */
    private splitSecret(res: Record<string, unknown> | null): WebhookWithSecret {
        if (!res) return { endpoint: null, secret: null };
        const secretKey = ['secret', 'signingSecret', 'signing_secret', 'webhookSecret'].find(k => typeof res[k] === 'string');
        const secret = secretKey ? res[secretKey] as string : null;
        const nested = res['endpoint'];
        const endpoint = (nested && typeof nested === 'object')
            ? nested as WebhookEndpoint
            : (typeof res['id'] === 'string' ? this.withoutSecret(res) : null);
        return { endpoint, secret };
    }

    private withoutSecret(res: Record<string, unknown>): WebhookEndpoint {
        const copy: Record<string, unknown> = { ...res };
        delete copy['secret'];
        delete copy['signingSecret'];
        delete copy['signing_secret'];
        delete copy['webhookSecret'];
        return copy as unknown as WebhookEndpoint;
    }
}
