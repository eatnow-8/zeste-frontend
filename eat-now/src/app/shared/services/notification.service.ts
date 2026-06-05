import { Injectable, OnDestroy, NgZone } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { Client, IMessage } from '@stomp/stompjs';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { environment } from '../../../environments/environment';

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

    const username = this.userName.split('@')[0].toLowerCase();
    const token    = this.loginService.getToken() || '';

    // Convert http/https to ws/wss protocols for native WebSocket
    let rawWsUrl = environment.wsBaseUrl;
    if (rawWsUrl.startsWith('http://')) {
      rawWsUrl = rawWsUrl.replace('http://', 'ws://');
    } else if (rawWsUrl.startsWith('https://')) {
      rawWsUrl = rawWsUrl.replace('https://', 'wss://');
    }

    // Spring STOMP / SockJS fallback allows raw WebSocket connection at /websocket
    if (!rawWsUrl.endsWith('/websocket')) {
      rawWsUrl = `${rawWsUrl}/websocket`;
    }

    const wsUrl = `${rawWsUrl}?token=${encodeURIComponent(token)}`;
    console.log(`[STOMP] Connecting to ${rawWsUrl} as ${username}`);

    this.stompClient = new Client({
      webSocketFactory: () => new WebSocket(wsUrl),

      // Also pass token in STOMP CONNECT frame headers (belt-and-suspenders)
      connectHeaders: {
        Authorization: `Bearer ${token}`,
        username
      },

      reconnectDelay: 5000,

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

  private disconnect(): void {
    if (this.stompClient) {
      this.stompClient.deactivate();
      this.stompClient = null;
    }
  }

  private playNotificationSound(): void {
    try {
      const audioUrl = window.location.origin + '/assets/audio/notification.wav';
      const audio = new Audio(audioUrl);
      audio.volume = 1.0;
      audio.load();
      audio.play().catch(err => {
        console.warn('[Notification] Audio playback failed:', err);
      });
    } catch (err) {
      console.warn('[Notification] Audio creation failed:', err);
    }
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
      }
    }
    // Always forward so NgRx effects / toast can react
    this.notificationSubject.next(mapped);
  }

  // ─── REST API helpers ─────────────────────────────────────────────────────────

  public loadNotificationsFromApi(): void {
    if (!this.userName) return;
    this.loadingSubject.next(true);
    const parsedUser = this.userName.split('@')[0].toLowerCase();
    const url = `${environment.apiBaseUrl}/communication/notifications/all`;
    this.http.post<any[]>(url, { receiverId: parsedUser }).subscribe({
      next: (list) => {
        const mapped: Notification[] = list.map(n => ({
          ...n,
          isRead: n.isRead !== undefined ? n.isRead : (n.read ?? false)
        }));
        this.notificationsListSubject.next(mapped);
        this.unreadCountSubject.next(mapped.filter(n => !n.isRead).length);
        this.loadingSubject.next(false);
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
    const parsedUser = this.userName.split('@')[0].toLowerCase();
    const url = `${environment.apiBaseUrl}/communication/notifications/unread`;
    this.http.post<any[]>(url, { receiverId: parsedUser }).subscribe({
      next: (list) => {
        const mapped: Notification[] = list.map(n => ({
          ...n,
          isRead: n.isRead !== undefined ? n.isRead : (n.read ?? false)
        }));
        this.notificationsListSubject.next(mapped);
        this.unreadCountSubject.next(mapped.filter(n => !n.isRead).length);
        this.loadingSubject.next(false);
      },
      error: (err) => {
        console.error('[Notification] Failed to load unread notifications:', err);
        this.loadingSubject.next(false);
      }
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
    const parsedUser = this.userName.split('@')[0].toLowerCase();
    this.http.post(
      `${environment.apiBaseUrl}/communication/notifications/mark-all-read`,
      { receiverId: parsedUser }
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
