import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { HttpClient } from '@angular/common/http';
import * as SockJS from 'sockjs-client';
import { Stomp } from '@stomp/stompjs';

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
  private receiverId: string | null = null;

  constructor(
    private loginService: LoginService,
    private http: HttpClient
  ) {
    this.receiverId = this.loginService.getUserSession()?.username || null;
    if (this.receiverId) {
      this.initWebSocket();
    }
  }

  private initWebSocket() {
    try {
      const socket = new (SockJS as any)(environment.wsBaseUrl);
      this.stompClient = Stomp.over(socket);

      // Disable logging for cleaner console in production
      this.stompClient.debug = () => {};

      this.stompClient.connect({}, (frame: any) => {
        console.log('Connected to WebSocket: ' + frame);
        
        // Subscription path from backend: /topic/notifications/{receiverId}
        this.stompClient.subscribe(`/topic/notifications/${this.receiverId}`, (message: any) => {
          if (message.body) {
            this.handleIncomingNotification(JSON.parse(message.body));
          }
        });
      }, (error: any) => {
        console.error('WebSocket connection error:', error);
        // Retry logic could go here
        setTimeout(() => this.initWebSocket(), 5000);
      });
    } catch (e) {
      console.error('Failed to initialize WebSocket client. Ensure SockJS and Stomp are available.', e);
    }
  }

  private handleIncomingNotification(notification: Notification) {
    this.notifications.unshift(notification);
    this.notificationSubject.next(notification);
    this.unreadCountSubject.next(this.unreadCountSubject.value + 1);
  }

  /**
   * Send a manual notification trigger (calls the backend POST endpoint)
   */
  sendManualNotification(req: NotificationRequest): Observable<any> {
    const url = `${environment.apiBaseUrl}/communication/notify`;
    return this.http.post(url, req);
  }

  getNotifications() {
    return this.notifications;
  }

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
