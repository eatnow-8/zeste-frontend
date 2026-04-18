// ─── State ────────────────────────────────────────────────────────────────────
export { AppState } from './app.state';

// ─── Auth ─────────────────────────────────────────────────────────────────────
export { authReducer, AuthState, initialAuthState } from './auth/auth.reducer';
export * as AuthActions from './auth/auth.actions';
export * as AuthSelectors from './auth/auth.selectors';
export { AuthEffects } from './auth/auth.effects';

// ─── Layout ───────────────────────────────────────────────────────────────────
export { layoutReducer, LayoutState, initialLayoutState } from './layout/layout.reducer';
export * as LayoutActions from './layout/layout.actions';
export * as LayoutSelectors from './layout/layout.selectors';

// ─── Notifications ────────────────────────────────────────────────────────────
export {
  notificationReducer,
  NotificationState,
  initialNotificationState
} from './notification/notification.reducer';
export * as NotificationActions from './notification/notification.actions';
export * as NotificationSelectors from './notification/notification.selectors';
export { NotificationEffects } from './notification/notification.effects';

// ─── Facade ───────────────────────────────────────────────────────────────────
export { StoreFacade } from './store.facade';
