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
        this.userName = this.loginService.getUsername()?.toLowerCase() || null;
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
    try {
      this.stompClient = new Client({
        webSocketFactory: () => new SockJS(environment.wsBaseUrl),
        debug: (msg: string) => console.log('STOMP DEBUG:', msg),
        reconnectDelay: 5000,
        heartbeatIncoming: 4000,
        heartbeatOutgoing: 4000,
        connectHeaders: {
          'ngrok-skip-browser-warning': 'true'
        }
      });

      console.log('Attempting WebSocket connection via ngrok for userName:', this.userName);

      this.stompClient.onConnect = (frame: any) => {
        console.log('✅ Connected to STOMP Broker. Frame:', frame);
        const path = `/topic/notifications/${this.userName || ''}`;
        console.log('Subscribing to:', path);
        this.stompClient.subscribe(path, (message: any) => {
          console.log('📩 Notification Body:', message.body);
          if (message.body) {
            this.handleIncomingNotification(JSON.parse(message.body));
          }
        });
      };

      this.stompClient.onStompError = (frame: any) => {
        console.error('❌ STOMP error', frame.headers['message']);
        console.log('STOMP details', frame.body);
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
    if (this.stompClient) {
      this.stompClient.disconnect();
    }
  }
}
