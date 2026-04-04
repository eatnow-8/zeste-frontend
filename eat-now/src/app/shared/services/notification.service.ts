import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class NotificationService implements OnDestroy {
  private ws: WebSocket | null = null;
  private reconnectTimer: any = null;
  private isDestroyed = false;
  private isConnecting = false;

  private notificationSubject = new Subject<Notification>();
  public notifications$ = this.notificationSubject.asObservable();

  private unreadCountSubject = new BehaviorSubject<number>(0);
  public unreadCount$ = this.unreadCountSubject.asObservable();

  private notifications: Notification[] = [];
  private userName: string | null = null;

  constructor(
    private loginService: LoginService,
    private http: HttpClient
  ) {
    this.loginService.authState$.subscribe(isLoggedIn => {
      if (isLoggedIn) {
        this.userName = this.loginService.getUsername() || null;
        if (this.userName) {
          this.connect();
        }
      } else {
        this.disconnect();
      }
    });
  }

  private getWsUrl(): string {
    // Native WebSocket can't send Authorization headers from browsers,
    // so we connect to the bare endpoint and authenticate via first message.
    const base = environment.wsBaseUrl
      .replace(/^http:\/\//i, 'ws://')
      .replace(/^https:\/\//i, 'wss://');
    return base;
  }

  private connect(): void {
    if (this.isDestroyed || this.isConnecting) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.isConnecting = true;
    const url = this.getWsUrl();
    console.log(`[WS] Connecting to: ${url} as ${this.userName}`);

    try {
      this.ws = new WebSocket(url);
    } catch (err) {
      console.error('[WS] Failed to create WebSocket:', err);
      this.isConnecting = false;
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.isConnecting = false;
      console.log('[WS] Connected — sending auth');
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      // Send Bearer token as first message (browser WebSocket cannot set Authorization header)
      const token = this.loginService.getToken();
      if (token && this.ws) {
        this.ws.send(JSON.stringify({
          Authorization: `Bearer ${token}`,
          username: this.userName
        }));
      }
    };

    this.ws.onmessage = (event: MessageEvent) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        this.handleIncomingNotification(data);
      } catch (err) {
        console.error('[WS] Failed to parse message:', err, event.data);
      }
    };

    this.ws.onerror = () => {
      this.isConnecting = false;
      console.warn('[WS] Connection error — will retry automatically');
    };

    this.ws.onclose = (event: CloseEvent) => {
      this.isConnecting = false;
      this.ws = null;
      if (!this.isDestroyed && this.userName) {
        console.log(`[WS] Connection closed (code=${event.code}), reconnecting in 5s...`);
        this.scheduleReconnect();
      }
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || this.isDestroyed) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 5000);
  }

  private disconnect(): void {
    this.userName = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null; // prevent reconnect trigger
      this.ws.close();
      this.ws = null;
    }
  }

  private handleIncomingNotification(notification: any): void {
    console.log('[WS] Notification received:', notification);
    const mapped: Notification = {
      ...notification,
      isRead: notification.isRead !== undefined ? notification.isRead : (notification.read ?? false)
    };
    this.notifications.unshift(mapped);
    this.notificationSubject.next(mapped);
    this.unreadCountSubject.next(this.unreadCountSubject.value + 1);
  }

  sendManualNotification(req: NotificationRequest): Observable<any> {
    const url = `${environment.apiBaseUrl}/communication/notify`;
    return this.http.post(url, req);
  }

  getNotifications(): Notification[] {
    return this.notifications;
  }

  markAllAsRead(): void {
    this.unreadCountSubject.next(0);
    this.notifications.forEach(n => (n.isRead = true));
  }

  ngOnDestroy(): void {
    this.isDestroyed = true;
    this.disconnect();
  }
}
