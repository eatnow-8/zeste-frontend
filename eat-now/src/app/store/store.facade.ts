import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { AppState } from './app.state';
import { UserSession } from '../auth/models/auth.models';
import { Notification } from './notification/notification.actions';

// Auth selectors & actions
import * as AuthSelectors from './auth/auth.selectors';
import * as AuthActions from './auth/auth.actions';

// Layout selectors & actions
import * as LayoutSelectors from './layout/layout.selectors';
import * as LayoutActions from './layout/layout.actions';

// Notification selectors & actions
import * as NotificationSelectors from './notification/notification.selectors';
import * as NotificationActions from './notification/notification.actions';

/**
 * StoreFacade
 *
 * Single point of entry for all NgRx store operations.
 * Components interact with this facade instead of dispatching/selecting directly,
 * which decouples the UI from the store implementation.
 *
 * Pattern: Facade (wraps NgRx Store behind a clean service API)
 */
@Injectable({ providedIn: 'root' })
export class StoreFacade {

  constructor(private store: Store<AppState>) {}

  // ─── Auth State ──────────────────────────────────────────────────────────────

  readonly isAuthenticated$: Observable<boolean> = this.store.select(AuthSelectors.selectIsAuthenticated);
  readonly session$: Observable<UserSession | null> = this.store.select(AuthSelectors.selectSession);
  readonly authLoading$: Observable<boolean> = this.store.select(AuthSelectors.selectIsLoading);
  readonly authError$: Observable<string | null> = this.store.select(AuthSelectors.selectAuthError);
  readonly username$: Observable<string> = this.store.select(AuthSelectors.selectUsername);
  readonly userRoles$: Observable<string[]> = this.store.select(AuthSelectors.selectUserRoles);
  readonly clientId$: Observable<string> = this.store.select(AuthSelectors.selectClientId);
  readonly childId$: Observable<string | null | undefined> = this.store.select(AuthSelectors.selectChildId);
  readonly isSuperAdmin$: Observable<boolean> = this.store.select(AuthSelectors.selectIsSuperAdmin);
  readonly isPasswordChangeRequired$: Observable<boolean> = this.store.select(AuthSelectors.selectIsPasswordChangeRequired);

  login(username: string, password: string): void {
    this.store.dispatch(AuthActions.login({ username, password }));
  }

  logout(): void {
    this.store.dispatch(AuthActions.logout());
  }

  restoreSession(): void {
    this.store.dispatch(AuthActions.restoreSession());
  }

  changePassword(oldPassword: string, newPassword: string): void {
    this.store.dispatch(AuthActions.changePassword({ oldPassword, newPassword }));
  }

  updateSession(partialSession: Partial<UserSession>): void {
    this.store.dispatch(AuthActions.updateSession({ partialSession }));
  }

  clearSession(): void {
    this.store.dispatch(AuthActions.clearSession());
  }

  // ─── Layout State ─────────────────────────────────────────────────────────────

  readonly sidebarCollapsed$: Observable<boolean> = this.store.select(LayoutSelectors.selectSidebarCollapsed);
  readonly isMobile$: Observable<boolean> = this.store.select(LayoutSelectors.selectIsMobile);
  readonly isTablet$: Observable<boolean> = this.store.select(LayoutSelectors.selectIsTablet);
  readonly isDesktop$: Observable<boolean> = this.store.select(LayoutSelectors.selectIsDesktop);
  readonly isDarkTheme$: Observable<boolean> = this.store.select(LayoutSelectors.selectIsDarkTheme);

  setSidebarCollapsed(collapsed: boolean): void {
    this.store.dispatch(LayoutActions.setSidebarCollapsed({ collapsed }));
  }

  toggleSidebar(): void {
    this.store.dispatch(LayoutActions.toggleSidebar());
  }

  setMobileView(isMobile: boolean): void {
    this.store.dispatch(LayoutActions.setMobileView({ isMobile }));
  }

  setTabletView(isTablet: boolean): void {
    this.store.dispatch(LayoutActions.setTabletView({ isTablet }));
  }

  setTheme(isDark: boolean): void {
    this.store.dispatch(LayoutActions.setTheme({ isDark }));
  }

  // ─── Notification State ───────────────────────────────────────────────────────

  readonly notifications$: Observable<Notification[]> = this.store.select(NotificationSelectors.selectAllNotifications);
  readonly unreadCount$: Observable<number> = this.store.select(NotificationSelectors.selectUnreadCount);
  readonly unreadNotifications$: Observable<Notification[]> = this.store.select(NotificationSelectors.selectUnreadNotifications);

  addNotification(notification: Notification): void {
    this.store.dispatch(NotificationActions.addNotification({ notification }));
  }

  markNotificationAsRead(id: string): void {
    this.store.dispatch(NotificationActions.markAsRead({ id }));
  }

  markAllNotificationsAsRead(): void {
    this.store.dispatch(NotificationActions.markAllAsRead());
  }

  clearNotifications(): void {
    this.store.dispatch(NotificationActions.clearNotifications());
  }

  setUnreadCount(count: number): void {
    this.store.dispatch(NotificationActions.setUnreadCount({ count }));
  }
}
