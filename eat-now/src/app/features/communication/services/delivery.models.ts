/** Models for the message delivery log (POST /communication/deliveries/search). */

export const DELIVERY_CHANNELS = ['EMAIL', 'SMS', 'WHATSAPP', 'IN_APP'] as const;
export type DeliveryChannel = typeof DELIVERY_CHANNELS[number];

export const DELIVERY_STATUSES = ['PENDING', 'SENT', 'DELIVERED', 'FAILED'] as const;

/** One message the platform tried to send (email, SMS, WhatsApp or in-app). */
export interface MessageDelivery {
    id: string;
    commandId?: string;
    clientId?: string;
    childClientId?: string;
    channel: string;
    templateCode?: string;
    recipient: string;
    status: string;
    attempts: number;
    providerRef?: string | null;
    lastError?: string | null;
    /** True when the message was only logged (no real provider connected, e.g. SMS/WhatsApp before Gupshup). */
    mockProvider: boolean;
    subject?: string | null;
    contentPreview?: string | null;
    source?: string;
    createdAt?: string;
    updatedAt?: string;
    sentAt?: string | null;
}

/** Body of deliveries/search. All fields optional; page is zero-based, size max 50. */
export interface DeliverySearchRequest {
    channel?: string;
    status?: string;
    templateCode?: string;
    recipient?: string;
    commandId?: string;
    /** Start of the createdAt range, ISO local date-time (assumed field name). */
    from?: string;
    /** End of the createdAt range, ISO local date-time (assumed field name). */
    to?: string;
    page: number;
    size: number;
}
