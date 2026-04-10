import { AuthState } from './auth/auth.reducer';
import { LayoutState } from './layout/layout.reducer';
import { NotificationState } from './notification/notification.reducer';

/**
 * Root application state interface.
 * Each feature slice is registered via StoreModule.forFeature() in AppModule.
 */
export interface AppState {
  auth: AuthState;
  layout: LayoutState;
  notifications: NotificationState;
}
