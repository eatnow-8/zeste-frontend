/** Models for the outbound webhook endpoints (/communication/webhooks/*). Plain JSON bodies. */

/** Page envelope returned by the communication service list/search calls. */
export interface CommPage<T> {
    content: T[];
    totalElements: number;
    page: number;
    size: number;
}

/** A registered webhook endpoint. The signing secret is never part of this record. */
export interface WebhookEndpoint {
    id: string;
    clientId?: string;
    childClientId?: string;
    name: string;
    url: string;
    /** Event type codes, or ['*'] for every event. */
    events: string[];
    active: boolean;
    description?: string;
    createdBy?: string;
    createdAt?: string;
    updatedAt?: string;
    lastDeliveryAt?: string;
    lastDeliveryStatus?: string;
    consecutiveFailures?: number;
}

/** Body of POST /communication/webhooks/create. */
export interface WebhookCreateRequest {
    name: string;
    url: string;
    events: string[];
    /** Platform (CEO) only: the hostel the endpoint belongs to. Hostel users never send it. */
    clientId?: string;
    active?: boolean;
    description?: string;
}

/** Body of POST /communication/webhooks/update (only the fields to change besides id). */
export interface WebhookUpdateRequest {
    id: string;
    name?: string;
    url?: string;
    events?: string[];
    active?: boolean;
    description?: string;
}

/**
 * Result of create / rotate-secret: the endpoint plus the signing secret, which the
 * server returns exactly once. It must only be shown to the user, never stored.
 */
export interface WebhookWithSecret {
    endpoint: WebhookEndpoint | null;
    secret: string | null;
}

/** Statuses of one webhook delivery attempt chain. */
export const WEBHOOK_DELIVERY_STATUSES = ['PENDING', 'DELIVERED', 'FAILED', 'DEAD'] as const;

/** Status values that mean the receiver accepted the event (the v2 spec also uses SENT). */
export const WEBHOOK_DONE_STATUSES = ['DELIVERED', 'SENT', 'SUCCESS'];
/** Status values that mean delivery gave up or failed. */
export const WEBHOOK_FAILED_STATUSES = ['FAILED', 'DEAD'];

/** One outbound webhook delivery (POST /communication/webhooks/deliveries, /redeliver). */
export interface WebhookDelivery {
    id: string;
    endpointId: string;
    clientId?: string;
    eventId?: string;
    eventType: string;
    payload?: string;
    status: string;
    attempts: number;
    nextAttemptAt?: string;
    leaseUntil?: string;
    lastStatusCode?: number | null;
    lastError?: string | null;
    lastResponseSnippet?: string | null;
    createdAt?: string;
    deliveredAt?: string | null;
}

export interface WebhookDeliveriesQuery {
    endpointId?: string;
    status?: string;
    page?: number;
    size?: number;
}

/** An event type a webhook can subscribe to. */
export interface WebhookEventType {
    code: string;
    label: string;
    description?: string;
}

/** Generic `{success, message}` answer of the communication service. */
export interface CommResult {
    success: boolean;
    message?: string;
}
