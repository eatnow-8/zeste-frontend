import { createEntityAdapter, EntityAdapter, EntityState } from '@ngrx/entity';
import { createReducer, on } from '@ngrx/store';
import { Notification } from './notification.actions';
import * as NotificationActions from './notification.actions';

export interface NotificationState extends EntityState<Notification> {
  unreadCount: number;
  isLoading: boolean;
}

export const notificationAdapter: EntityAdapter<Notification> =
  createEntityAdapter<Notification>({
    selectId: n => n.id,
    sortComparer: (a, b) =>
      new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  });

export const initialNotificationState: NotificationState =
  notificationAdapter.getInitialState({
    unreadCount: 0,
    isLoading: false
  });

export const notificationReducer = createReducer(
  initialNotificationState,

  on(NotificationActions.loadNotifications, state => ({
    ...state,
    isLoading: true
  })),

  on(NotificationActions.loadNotificationsSuccess, (state, { notifications }) => ({
    ...notificationAdapter.setAll(notifications, state),
    unreadCount: notifications.filter(n => !n.read).length,
    isLoading: false
  })),

  on(NotificationActions.addNotification, (state, { notification }) => ({
    ...notificationAdapter.addOne(notification, state),
    unreadCount: notification.read ? state.unreadCount : state.unreadCount + 1
  })),

  on(NotificationActions.markAsRead, (state, { id }) => ({
    ...notificationAdapter.updateOne({ id, changes: { read: true } }, state),
    unreadCount: Math.max(0, state.unreadCount - 1)
  })),

  on(NotificationActions.markAllAsRead, state => ({
    ...notificationAdapter.map(n => ({ ...n, read: true }), state),
    unreadCount: 0
  })),

  on(NotificationActions.clearNotifications, state => ({
    ...notificationAdapter.removeAll(state),
    unreadCount: 0,
    isLoading: false
  })),

  on(NotificationActions.setUnreadCount, (state, { count }) => ({
    ...state,
    unreadCount: count
  }))
);
