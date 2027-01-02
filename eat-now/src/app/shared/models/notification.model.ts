export interface Notification {
    id?: string;
    clientId: string;
    receiverId: string;
    title: string;
    message: string;
    type: string;
    isRead: boolean;
    readAt?: string | null;
    createdAt: Date | string;
}

export interface NotificationRequest {
    clientId: string;
    receiverId: string;
    title: string;
    message: string;
    type: string;
}

/** The complaint a notification is about ("... complaint #CMP-12 ..."), so that a click can open it. */
export function complaintNumberOf(n: { message?: string }): string | null {
    return /complaint #([\w-]+)/i.exec(n.message ?? '')?.[1] ?? null;
}
