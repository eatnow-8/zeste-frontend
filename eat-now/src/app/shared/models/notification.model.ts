export interface Notification {
    id?: string;
    clientId: string;
    receiverId: string;
    title: string;
    message: string;
    type: string;
    isRead: boolean;
    createdAt: Date | string;
}

export interface NotificationRequest {
    clientId: string;
    receiverId: string;
    title: string;
    message: string;
    type: string;
}
