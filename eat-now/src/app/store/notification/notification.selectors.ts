import { createFeatureSelector, createSelector } from '@ngrx/store';
import { NotificationState, notificationAdapter } from './notification.reducer';

export const selectNotificationState =
  createFeatureSelector<NotificationState>('notifications');

const { selectAll, selectEntities, selectTotal } =
  notificationAdapter.getSelectors(selectNotificationState);

export const selectAllNotifications = selectAll;
export const selectNotificationEntities = selectEntities;
export const selectNotificationTotal = selectTotal;

export const selectUnreadCount = createSelector(
  selectNotificationState,
  state => state.unreadCount
);

export const selectUnreadNotifications = createSelector(
  selectAllNotifications,
  notifications => notifications.filter(n => !n.read)
);

export const selectNotificationsLoading = createSelector(
  selectNotificationState,
  state => state.isLoading
);
