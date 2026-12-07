import { TestBed } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';
import { Client, IMessage, StompHeaders } from '@stomp/stompjs';

import { NotificationService } from './notification.service';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { environment } from '../../../environments/environment';

/** Builds an unsigned JWT with the given payload (only the payload is read by the service). */
function buildJwt(payload: object): string {
  const enc = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${enc({ alg: 'HS256' })}.${enc(payload)}.sig`;
}

describe('NotificationService', () => {
  let service: NotificationService;
  let httpMock: HttpTestingController;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let authStateSubject: BehaviorSubject<boolean>;
  let activateSpy: jasmine.Spy;
  let deactivateSpy: jasmine.Spy;
  let subscribeSpy: jasmine.Spy;

  const ALL_URL = `${environment.apiBaseUrl}/communication/notifications/all`;
  const UNREAD_URL = `${environment.apiBaseUrl}/communication/notifications/unread`;
  const UNREAD_COUNT_URL = `${environment.apiBaseUrl}/communication/notifications/unread-count`;

  const sampleNotification: Notification = {
    id: 'n1',
    clientId: 'client-001',
    receiverId: 'john.doe',
    title: 'Test Notification',
    message: 'This is a test',
    type: 'INFO',
    isRead: false,
    createdAt: new Date().toISOString()
  };

  /** The STOMP client the service created on the last connect(). */
  function stompClient(): Client {
    return (service as unknown as { stompClient: Client }).stompClient;
  }

  /** Logs in, answers the initial REST loads, simulates the STOMP connect and returns the message handler. */
  function loginAndConnect(initial: Partial<Notification>[] = [], unread = 0): (msg: object) => void {
    authStateSubject.next(true);
    httpMock.expectOne(ALL_URL).flush(initial);
    httpMock.expectOne(UNREAD_COUNT_URL).flush({ count: unread });
    stompClient().onConnect({} as never);
    const handler = subscribeSpy.calls.mostRecent().args[1] as (m: IMessage) => void;
    return (payload: object) => handler({ body: JSON.stringify(payload) } as IMessage);
  }

  beforeEach(() => {
    authStateSubject = new BehaviorSubject<boolean>(false);

    loginServiceSpy = jasmine.createSpyObj<LoginService>(
      'LoginService',
      ['getUsername', 'getToken'],
      { authState$: authStateSubject.asObservable() }
    );
    loginServiceSpy.getUsername.and.returnValue('john.doe');
    loginServiceSpy.getToken.and.returnValue(buildJwt({ sub: 'jwt-subject' }));

    // Never open a real socket: stub the STOMP client lifecycle.
    activateSpy = spyOn(Client.prototype, 'activate').and.stub();
    deactivateSpy = spyOn(Client.prototype, 'deactivate').and.returnValue(Promise.resolve());
    subscribeSpy = spyOn(Client.prototype, 'subscribe').and.returnValue({ id: 's1', unsubscribe: () => {} });

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        NotificationService,
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });

    service = TestBed.inject(NotificationService);
    httpMock = TestBed.inject(HttpTestingController);
    // Avoid real audio playback in the browser under test.
    spyOn(service as unknown as { playNotificationSound: () => void }, 'playNotificationSound').and.stub();
  });

  afterEach(() => {
    httpMock.verify();
    service.ngOnDestroy();
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should initialize unreadCount$ to 0', (done) => {
    service.unreadCount$.subscribe(count => {
      expect(count).toBe(0);
      done();
    });
  });

  // ── Connection lifecycle ──────────────────────────────────────────────────

  it('should load notifications and activate the STOMP client when authState$ emits true', () => {
    authStateSubject.next(true);
    httpMock.expectOne(ALL_URL).flush([]);
    httpMock.expectOne(UNREAD_COUNT_URL).flush({ count: 0 });
    expect(activateSpy).toHaveBeenCalledTimes(1);
  });

  it('should NOT connect when authState$ emits false', () => {
    authStateSubject.next(false);
    expect(activateSpy).not.toHaveBeenCalled();
  });

  it('should NOT connect or load when getUsername() returns null', () => {
    loginServiceSpy.getUsername.and.returnValue(null);
    authStateSubject.next(true);
    expect(activateSpy).not.toHaveBeenCalled();
    httpMock.expectNone(ALL_URL);
  });

  it('should send the token only in the STOMP CONNECT headers, not in the URL', () => {
    authStateSubject.next(true);
    httpMock.expectOne(ALL_URL).flush([]);
    httpMock.expectOne(UNREAD_COUNT_URL).flush({ count: 0 });
    const headers = stompClient().connectHeaders as StompHeaders;
    expect(headers['Authorization']).toBe(`Bearer ${loginServiceSpy.getToken()}`);
  });

  it('should subscribe to the topic of the token subject on connect', () => {
    loginAndConnect();
    expect(subscribeSpy.calls.mostRecent().args[0]).toBe('/topic/notifications/jwt-subject');
  });

  it('should fall back to the username topic when the token has no subject', () => {
    loginServiceSpy.getToken.and.returnValue(null);
    loginAndConnect();
    expect(subscribeSpy.calls.mostRecent().args[0]).toBe('/topic/notifications/john.doe');
  });

  it('should deactivate the client and clear state when logged out', () => {
    loginAndConnect([sampleNotification], 1);
    authStateSubject.next(false);
    expect(deactivateSpy).toHaveBeenCalled();
    expect(service.getNotifications()).toEqual([]);
    let count = -1;
    service.unreadCount$.subscribe(c => count = c);
    expect(count).toBe(0);
  });

  // ── REST loading ──────────────────────────────────────────────────────────

  it('should map the REST list ("read" -> isRead) and take the badge count from the server', () => {
    loginAndConnect([{ ...sampleNotification, isRead: undefined, read: true } as unknown as Notification], 7);
    expect(service.getNotifications()[0].isRead).toBeTrue();
    let count = -1;
    service.unreadCount$.subscribe(c => count = c);
    expect(count).toBe(7);
  });

  it('should stop loading when the REST list fails', () => {
    spyOn(console, 'error');
    authStateSubject.next(true);
    httpMock.expectOne(ALL_URL).flush(null, { status: 500, statusText: 'Server Error' });
    let loading = true;
    service.isLoading$.subscribe(l => loading = l);
    expect(loading).toBeFalse();
  });

  it('loadUnreadNotifications() should load the unread list', () => {
    loginAndConnect();
    service.loadUnreadNotifications();
    httpMock.expectOne(UNREAD_URL).flush([sampleNotification]);
    httpMock.expectOne(UNREAD_COUNT_URL).flush({ count: 1 });
    expect(service.getNotifications().length).toBe(1);
  });

  // ── Incoming notification handling ────────────────────────────────────────

  it('should emit incoming notification on notifications$', (done) => {
    const push = loginAndConnect();
    service.notifications$.subscribe(notif => {
      expect(notif.title).toBe(sampleNotification.title);
      expect(notif.type).toBe('INFO');
      done();
    });
    push(sampleNotification);
  });

  it('should increment unreadCount$ for an unread incoming notification', () => {
    const push = loginAndConnect();
    push(sampleNotification);
    let count = -1;
    service.unreadCount$.subscribe(c => count = c);
    expect(count).toBe(1);
  });

  it('should prepend new notifications (most recent first)', () => {
    const push = loginAndConnect();
    push({ ...sampleNotification, id: 'n1', title: 'First' });
    push({ ...sampleNotification, id: 'n2', title: 'Second' });
    const all = service.getNotifications();
    expect(all[0].title).toBe('Second');
    expect(all[1].title).toBe('First');
  });

  it('should ignore a duplicate notification already in the list', () => {
    const push = loginAndConnect([sampleNotification], 1);
    push(sampleNotification);
    expect(service.getNotifications().length).toBe(1);
  });

  it('should map backend "read" field to "isRead" when isRead is undefined', (done) => {
    const push = loginAndConnect();
    service.notifications$.subscribe(notif => {
      expect(notif.isRead).toBeTrue();
      done();
    });
    push({ ...sampleNotification, isRead: undefined, read: true });
  });

  it('should default isRead to false when neither isRead nor read is provided', (done) => {
    const push = loginAndConnect();
    const payload: Partial<Notification> = { ...sampleNotification };
    delete payload.isRead;
    service.notifications$.subscribe(notif => {
      expect(notif.isRead).toBeFalse();
      done();
    });
    push(payload);
  });

  it('getNotifications() should return empty array initially', () => {
    expect(service.getNotifications()).toEqual([]);
  });

  // ── markAsReadLocal / markAllAsRead / delete ──────────────────────────────

  it('markAsReadLocal() should mark one notification read, decrement the badge and sync', () => {
    loginAndConnect([sampleNotification], 1);
    service.markAsReadLocal('n1');
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/communication/notifications/mark-read`);
    expect(req.request.body).toEqual({ id: 'n1' });
    req.flush({});
    expect(service.getNotifications()[0].isRead).toBeTrue();
    let count = -1;
    service.unreadCount$.subscribe(c => count = c);
    expect(count).toBe(0);
  });

  it('markAllAsRead() should mark everything read, reset the badge and sync', () => {
    const push = loginAndConnect();
    push(sampleNotification);
    push({ ...sampleNotification, id: 'n2' });

    service.markAllAsRead();
    httpMock.expectOne(`${environment.apiBaseUrl}/communication/notifications/mark-all-read`).flush({});

    service.getNotifications().forEach(n => expect(n.isRead).toBeTrue());
    let count = -1;
    service.unreadCount$.subscribe(c => count = c);
    expect(count).toBe(0);
  });

  it('markAllAsRead() should not call the API when not logged in', () => {
    expect(() => service.markAllAsRead()).not.toThrow();
    httpMock.expectNone(`${environment.apiBaseUrl}/communication/notifications/mark-all-read`);
  });

  it('deleteNotificationLocal() should remove the notification and sync', () => {
    loginAndConnect([sampleNotification], 1);
    service.deleteNotificationLocal('n1');
    httpMock.expectOne(`${environment.apiBaseUrl}/communication/notifications/delete`).flush({});
    expect(service.getNotifications()).toEqual([]);
  });

  // ── sendManualNotification() ──────────────────────────────────────────────

  it('sendManualNotification() should POST to the notify endpoint', () => {
    const req: NotificationRequest = {
      clientId: 'client-001',
      receiverId: 'john.doe',
      title: 'Manual Notification',
      message: 'Triggered by test',
      type: 'INFO'
    };

    service.sendManualNotification(req).subscribe();

    const httpReq = httpMock.expectOne(`${environment.apiBaseUrl}/communication/notify`);
    expect(httpReq.request.method).toBe('POST');
    expect(httpReq.request.body).toEqual(req);
    httpReq.flush({ success: true });
  });

  it('sendManualNotification() should pass through HTTP error to subscriber', () => {
    const req: NotificationRequest = {
      clientId: 'c1', receiverId: 'u1', title: 'Fail', message: 'Should fail', type: 'ERROR'
    };

    let errorReceived = false;
    service.sendManualNotification(req).subscribe({ error: () => { errorReceived = true; } });

    httpMock.expectOne(`${environment.apiBaseUrl}/communication/notify`).error(new ProgressEvent('Network error'));
    expect(errorReceived).toBeTrue();
  });

  // ── ngOnDestroy ───────────────────────────────────────────────────────────

  it('ngOnDestroy() should deactivate the STOMP client', () => {
    loginAndConnect();
    service.ngOnDestroy();
    expect(deactivateSpy).toHaveBeenCalled();
    expect(stompClient()).toBeNull();
  });

  it('ngOnDestroy() should not throw when there is no connection', () => {
    expect(() => service.ngOnDestroy()).not.toThrow();
  });
});
