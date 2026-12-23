import { Injectable, OnDestroy, NgZone } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { Client, IMessage } from '@stomp/stompjs';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { environment } from '../../../environments/environment';
import { resolveWsUrl } from '../../../environments/runtime-config';

/** Set on this device when the user turns off push alerts on the profile screen. */
export const SYSTEM_ALERTS_OFF = 'oh-system-alerts-off';

@Injectable({
  providedIn: 'root'
})
export class NotificationService implements OnDestroy {
  private stompClient: Client | null = null;

  // Individual new notification stream (consumed by NgRx effects / toast)
  private notificationSubject = new Subject<Notification>();
  public notifications$ = this.notificationSubject.asObservable();

  // Full list — header dropdown and notifications page subscribe to this
  private notificationsListSubject = new BehaviorSubject<Notification[]>([]);
  public notificationsList$ = this.notificationsListSubject.asObservable();

  // Loading state for notifications page skeleton
  private loadingSubject = new BehaviorSubject<boolean>(false);
  public isLoading$ = this.loadingSubject.asObservable();

  // Unread badge count
  private unreadCountSubject = new BehaviorSubject<number>(0);
  public unreadCount$ = this.unreadCountSubject.asObservable();

  private userName: string | null = null;

  constructor(
    private loginService: LoginService,
    private http: HttpClient,
    private ngZone: NgZone
  ) {
    this.loginService.authState$.subscribe(isLoggedIn => {
      if (isLoggedIn) {
        this.userName = this.loginService.getUsername() || null;
        if (this.userName) {
          this.loadNotificationsFromApi();
          this.connect();
        }
      } else {
        this.disconnect();
        this.notificationsListSubject.next([]);
        this.unreadCountSubject.next(0);
      }
    });
  }

  // ─── STOMP + Native WebSocket connection ───────────────────────────────────────

  private connect(): void {
    if (!this.userName) return;
    this.disconnect(); // clean up any existing client

    const token    = this.loginService.getToken() || '';
    // The backend only allows SUBSCRIBE to /topic/notifications/<token subject>, exactly as in the token.
    const username = this.tokenSubject(token) || this.userName;

    // Absolute (http/https/ws/wss) or same-origin ("/ws" behind nginx / the ALB) → ws(s) URL.
    let wsUrl = resolveWsUrl(environment.wsBaseUrl);
    // Spring STOMP / SockJS fallback allows raw WebSocket connection at /websocket
    if (!wsUrl.endsWith('/websocket')) {
      wsUrl = `${wsUrl}/websocket`;
    }

    this.stompClient = new Client({
      webSocketFactory: () => new WebSocket(wsUrl),

      // v2 guide: the token goes in the STOMP CONNECT headers only — never in the URL,
      // where it would be written to proxy / load-balancer access logs.
      connectHeaders: {
        Authorization: `Bearer ${token}`
      },

      // Jittered so thousands of open tabs don't reconnect in lockstep when a communication pod restarts.
      reconnectDelay: 5000 + Math.floor(Math.random() * 5000),

      onConnect: () => {
        console.log(`[STOMP] Connected — subscribing to /topic/notifications/${username}`);
        this.stompClient?.subscribe(
          `/topic/notifications/${username}`,
          (message: IMessage) => {
            try {
              const data = JSON.parse(message.body);
              // STOMP callbacks fire outside Angular's NgZone — run() triggers change detection
              this.ngZone.run(() => this.handleIncomingNotification(data));
            } catch (err) {
              console.error('[STOMP] Failed to parse notification payload:', err, message.body);
            }
          }
        );
      },

      onStompError: (frame) => {
        console.error('[STOMP] Broker error:', frame.headers['message'], frame.body);
      },

      onWebSocketError: () => {
        console.warn('[STOMP] WebSocket error — will auto-reconnect in 5 s');
      }
    });

    this.stompClient.activate();
  }

  /** The JWT `sub` claim (the username the backend uses for the notification topic). */
  private tokenSubject(token: string): string | null {
    try {
      const part = token.split('.')[1];
      if (!part) return null;
      const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)));
      return typeof payload?.sub === 'string' && payload.sub ? payload.sub : null;
    } catch {
      return null;
    }
  }

  private disconnect(): void {
    if (this.stompClient) {
      this.stompClient.deactivate();
      this.stompClient = null;
    }
  }

  /** One shared element: browsers (esp. mobile) only allow play() on an element a user gesture has already played. */
  private audio: HTMLAudioElement | null = null;

  private getAudio(): HTMLAudioElement {
    if (!this.audio) {
      this.audio = new Audio(window.location.origin + '/assets/audio/notification.wav');
      this.audio.preload = 'auto';
      const unlock = () => {
        const a = this.audio!;
        a.muted = true;
        a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
      };
      document.addEventListener('pointerdown', unlock, { once: true });
    }
    return this.audio;
  }

  private playNotificationSound(): void {
    const a = this.getAudio();
    a.currentTime = 0;
    a.play().catch(err => console.warn('[Notification] Audio playback blocked until the user taps the page:', err));
  }

  /** Call from a tap handler. */
  public requestSystemPermission(): void {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  /** OS-level notification when the app is open but in the background / screen on another tab. Not a push: nothing arrives once the app is closed. */
  private showSystemNotification(title: string, body: string): void {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
    if (localStorage.getItem(SYSTEM_ALERTS_OFF)) return;
    const opts = { body, icon: 'assets/icons/onehostel-icon.svg', tag: 'onehostel-notification' };
    navigator.serviceWorker?.getRegistration().then(reg => reg ? reg.showNotification(title, opts) : void new Notification(title, opts))
      .catch(() => undefined);
  }

  private handleIncomingNotification(data: any): void {
    console.log('[STOMP] Notification received:', data);
    const mapped: Notification = {
      id:         data.id,
      clientId:   data.clientId   ?? '',
      receiverId: data.receiverId ?? '',
      title:      data.title      ?? 'New Notification',
      message:    data.message    ?? '',
      type:       data.type       ?? 'info',
      isRead:     data.isRead !== undefined ? data.isRead : (data.read ?? false),
      readAt:     data.readAt     ?? null,
      createdAt:  data.createdAt  ?? new Date().toISOString()
    };

    const current = this.notificationsListSubject.value;
    // Avoid duplicates when the HTTP load and STOMP message arrive for the same notification
    if (!current.find(n => n.id === mapped.id)) {
      this.notificationsListSubject.next([mapped, ...current]);
      if (!mapped.isRead) {
        this.unreadCountSubject.next(this.unreadCountSubject.value + 1);
        this.playNotificationSound();
        this.showSystemNotification(mapped.title, mapped.message);
      }
    }
    // Always forward so NgRx effects / toast can react
    this.notificationSubject.next(mapped);
  }

  // ─── REST API helpers ─────────────────────────────────────────────────────────

  public loadNotificationsFromApi(): void {
    if (!this.userName) return;
    this.loadingSubject.next(true);
    const url = `${environment.apiBaseUrl}/communication/notifications/all`;
    // The receiver always comes from the token on the backend.
    this.http.post<any[]>(url, {}).subscribe({
      next: (list) => {
        const mapped: Notification[] = list.map(n => ({
          ...n,
          isRead: n.isRead !== undefined ? n.isRead : (n.read ?? false)
        }));
        this.notificationsListSubject.next(mapped);
        this.loadingSubject.next(false);
        this.loadUnreadCount();
      },
      error: (err) => {
        console.error('[Notification] Failed to load notifications:', err);
        this.loadingSubject.next(false);
      }
    });
  }

  public loadUnreadNotifications(): void {
    if (!this.userName) return;
    this.loadingSubject.next(true);
    const url = `${environment.apiBaseUrl}/communication/notifications/unread`;
    this.http.post<any[]>(url, {}).subscribe({
      next: (list) => {
        const mapped: Notification[] = list.map(n => ({
          ...n,
          isRead: n.isRead !== undefined ? n.isRead : (n.read ?? false)
        }));
        this.notificationsListSubject.next(mapped);
        this.loadingSubject.next(false);
        this.loadUnreadCount();
      },
      error: (err) => {
        console.error('[Notification] Failed to load unread notifications:', err);
        this.loadingSubject.next(false);
      }
    });
  }

  /** Badge count from the server (the lists are capped at 50 items, so counting them is wrong). */
  public loadUnreadCount(): void {
    if (!this.userName) return;
    this.http.post<{ count: number }>(`${environment.apiBaseUrl}/communication/notifications/unread-count`, {})
      .subscribe({
        next: (res) => this.unreadCountSubject.next(Number(res?.count) || 0),
        error: (err) => console.error('[Notification] Failed to load unread count:', err)
      });
  }

  // Snapshot for one-shot reads
  getNotifications(): Notification[] {
    return this.notificationsListSubject.value;
  }

  sendManualNotification(req: NotificationRequest): Observable<any> {
    return this.http.post(`${environment.apiBaseUrl}/communication/notify`, req);
  }

  // Mark single as read: update local immediately, then sync to API
  markAsReadLocal(id: string): void {
    const current = this.notificationsListSubject.value;
    const target = current.find(n => n.id === id);
    if (!target || target.isRead) return;

    this.notificationsListSubject.next(
      current.map(n => n.id === id ? { ...n, isRead: true } : n)
    );
    this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.value - 1));

    this.http.post<any>(`${environment.apiBaseUrl}/communication/notifications/mark-read`, { id })
      .subscribe({ error: err => console.error('[Notification] Mark-read API failed:', err) });
  }

  // Mark all read: update local immediately, then sync to API
  markAllAsRead(): void {
    this.notificationsListSubject.next(
      this.notificationsListSubject.value.map(n => ({ ...n, isRead: true }))
    );
    this.unreadCountSubject.next(0);

    if (!this.userName) return;
    this.http.post(
      `${environment.apiBaseUrl}/communication/notifications/mark-all-read`,
      {}
    ).subscribe({ error: err => console.error('[Notification] Mark-all-read API failed:', err) });
  }

  // Delete: update local immediately, then sync to API
  deleteNotificationLocal(id: string): void {
    const current = this.notificationsListSubject.value;
    const target = current.find(n => n.id === id);
    this.notificationsListSubject.next(current.filter(n => n.id !== id));
    if (target && !target.isRead) {
      this.unreadCountSubject.next(Math.max(0, this.unreadCountSubject.value - 1));
    }

    this.http.post(`${environment.apiBaseUrl}/communication/notifications/delete`, { id })
      .subscribe({ error: err => console.error('[Notification] Delete API failed:', err) });
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
