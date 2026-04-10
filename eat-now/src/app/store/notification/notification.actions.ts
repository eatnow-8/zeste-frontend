import { createAction, props } from '@ngrx/store';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  timestamp: Date;
  read: boolean;
}

export const loadNotifications = createAction('[Notification] Load Notifications');

export const loadNotificationsSuccess = createAction(
  '[Notification] Load Notifications Success',
  props<{ notifications: Notification[] }>()
);

export const addNotification = createAction(
  '[Notification] Add Notification',
  props<{ notification: Notification }>()
);

export const markAsRead = createAction(
  '[Notification] Mark As Read',
  props<{ id: string }>()
);

export const markAllAsRead = createAction('[Notification] Mark All As Read');

export const clearNotifications = createAction('[Notification] Clear Notifications');

export const setUnreadCount = createAction(
  '[Notification] Set Unread Count',
  props<{ count: number }>()
);
