import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { HttpClient } from '@angular/common/http';
import SockJS from 'sockjs-client';
import { Client } from '@stomp/stompjs';

@Injectable({
  providedIn: 'root'
})
export class NotificationService implements OnDestroy {
  private stompClient: any;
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
          this.initWebSocket();
        }
      } else {
        this.disconnect();
      }
    });
  }

  private disconnect() {
    if (this.stompClient) {
      this.stompClient.deactivate();
      this.stompClient = null;
    }
  }

  private initWebSocket() {
    if (!this.userName) return;

    try {
      // Prevent duplicate activation
      if (this.stompClient && this.stompClient.active) {
        console.log('WebSocket already active for:', this.userName);
        return;
      }

      // Deactivate existing if any stale instance exists
      if (this.stompClient) {
        this.stompClient.deactivate();
      }

      this.stompClient = new Client({
        // Use SockJS for WebSocket connection (required for Spring Boot STOMP endpoints with .withSockJS())
        webSocketFactory: () => new SockJS(environment.wsBaseUrl),
        debug: (msg: string) => {
          // Keep console clean: only log essential connection info
          if (msg.includes('CONNECTED') || msg.includes('ERROR')) {
            console.log('STOMP INFO:', msg);
          }
        },
        reconnectDelay: 10000, // Increase delay to reduce console noise during outages
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
        connectHeaders: {
          'ngrok-skip-browser-warning': 'true',
          'Authorization': `Bearer ${this.loginService.getToken()}`,
          'login': this.userName,
          'username': this.userName // Redundant for some backend configurations
        },
        onWebSocketError: (event) => {
          // Log only once as a single warning to keep console clean
          console.warn('📡 Notification WebSocket currently unavailable. Service will retry automatically.');
        },
        onWebSocketClose: () => {
          // No log here to prevent continuous retry spam in console
        }
      });

      console.log(`🔗 Initializing WebSocket for user: [${this.userName}]`);

      this.stompClient.onConnect = (frame: any) => {
        console.log('✅ WebSocket Connected Successfully');
        
        // Subscribe to user-specific notification topic
        const path = `/topic/notifications/${this.userName}`;
        console.log(`📡 Subscribing to topic: ${path}`);
        
        this.stompClient.subscribe(path, (message: any) => {
          if (message.body) {
            console.log('📩 New Notification Received:', message.body);
            try {
              this.handleIncomingNotification(JSON.parse(message.body));
            } catch (err) {
              console.error('Error parsing notification body:', err);
            }
          }
        });
      };

      this.stompClient.onStompError = (frame: any) => {
        console.error('❌ STOMP Protocol Error:', frame.headers['message']);
        console.log('Error Details:', frame.body);
      };

      this.stompClient.activate();
    } catch (e) {
      console.error('Failed to initialize STOMP client.', e);
    }
  }

  private handleIncomingNotification(notification: any) {
    console.log('🔔 Received Notification Object:', notification);
    
    // Map backend property 'read' to frontend 'isRead' if necessary
    const mappedNotif: Notification = {
      ...notification,
      isRead: notification.isRead !== undefined ? notification.isRead : (notification.read || false)
    };
    
    this.notifications.unshift(mappedNotif);
    this.notificationSubject.next(mappedNotif);
    this.unreadCountSubject.next(this.unreadCountSubject.value + 1);
  }

  /**
   * Send a manual notification trigger (calls the backend POST endpoint)
   */
  sendManualNotification(req: NotificationRequest): Observable<any> {
    const url = `${environment.apiBaseUrl}/communication/notify`;
    return this.http.post(url, req);
  }

  /** Returns the current in-memory list of received notifications. */
  getNotifications() {
    return this.notifications;
  }

  /** Resets the unread counter to zero and marks all cached notifications as read. */
  markAllAsRead() {
    this.unreadCountSubject.next(0);
    this.notifications.forEach(n => n.isRead = true);
  }

  ngOnDestroy() {
    this.disconnect();
  }
}
