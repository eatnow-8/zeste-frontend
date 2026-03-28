import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import { BehaviorSubject, Subject } from 'rxjs';

import { NotificationService } from './notification.service';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { environment } from '../../../environments/environment';

// ─── STOMP / SockJS mocks ─────────────────────────────────────────────────────

/**
 * Minimal fake STOMP client.  Tests can trigger onConnect / onStompError
 * by calling the corresponding callback directly.
 */
class FakeStompClient {
  onConnect: ((frame: any) => void) | null = null;
  onStompError: ((frame: any) => void) | null = null;

  private subscriptions: { [path: string]: (msg: any) => void } = {};

  activate = jasmine.createSpy('activate');
  deactivate = jasmine.createSpy('deactivate');
  disconnect = jasmine.createSpy('disconnect');

  subscribe(path: string, cb: (msg: any) => void): void {
    this.subscriptions[path] = cb;
  }

  /** Helper used by tests to push a message on a topic. */
  simulateMessage(path: string, body: object): void {
    const cb = this.subscriptions[path];
    if (cb) {
      cb({ body: JSON.stringify(body) });
    }
  }

  /** Trigger the onConnect handler. */
  triggerConnect(frame: any = {}): void {
    if (this.onConnect) this.onConnect(frame);
  }

  /** Trigger the onStompError handler. */
  triggerError(frame: any = { headers: { message: 'err' }, body: '' }): void {
    if (this.onStompError) this.onStompError(frame);
  }
}

// Mocked instance shared between the service and the test suite
let fakeStompInstance: FakeStompClient;

// Override the @stomp/stompjs Client so no real WebSocket is opened
jest: {};   // suppress "jest" global warning in Karma environments (harmless no-op)

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('NotificationService', () => {
  let service: NotificationService;
  let httpMock: HttpTestingController;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let authStateSubject: BehaviorSubject<boolean>;

  // Sample notification payload
  const sampleNotification: Notification = {
    id: 'n1',
    clientId: 'client-001',
    receiverId: 'john.doe',
    title: 'Test Title',
    message: 'Test message body',
    type: 'INFO',
    isRead: false,
    createdAt: new Date().toISOString()
  };

  beforeEach(() => {
    authStateSubject = new BehaviorSubject<boolean>(false);
    fakeStompInstance = new FakeStompClient();

    loginServiceSpy = jasmine.createSpyObj<LoginService>(
      'LoginService',
      ['getUsername'],
      { authState$: authStateSubject.asObservable() }
    );
    loginServiceSpy.getUsername.and.returnValue('john.doe');

    // Patch the @stomp/stompjs Client constructor so the service gets our fake
    spyOn<any>(
      require('@stomp/stompjs'),
      'Client'
    ).and.callFake((_config: any) => fakeStompInstance);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        NotificationService,
        { provide: LoginService, useValue: loginServiceSpy }
      ]
    });

    service = TestBed.inject(NotificationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  // ─── Creation ────────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ─── WebSocket connection on login ────────────────────────────────────────────

  it('should call stompClient.activate when authState$ emits true', () => {
    authStateSubject.next(true);
    expect(fakeStompInstance.activate).toHaveBeenCalledTimes(1);
  });

  it('should NOT call activate when authState$ emits false', () => {
    authStateSubject.next(false);
    expect(fakeStompInstance.activate).not.toHaveBeenCalled();
  });

  it('should subscribe to the user-specific topic after STOMP connection', () => {
    authStateSubject.next(true);
    // Simulate the broker acknowledging the connection
    fakeStompInstance.triggerConnect();

    // The service should have registered on /topic/notifications/<username>
    expect(
      (fakeStompInstance as any).subscriptions['/topic/notifications/john.doe']
    ).toBeDefined();
  });

  // ─── Incoming notification handling ──────────────────────────────────────────

  it('should push incoming notification to notifications$ observable', (done) => {
    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    service.notifications$.subscribe(notif => {
      expect(notif.title).toBe(sampleNotification.title);
      expect(notif.isRead).toBeFalse();
      done();
    });

    fakeStompInstance.simulateMessage(
      '/topic/notifications/john.doe',
      sampleNotification
    );
  });

  it('should increment unreadCount$ when a new notification arrives', (done) => {
    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    const counts: number[] = [];
    service.unreadCount$.subscribe(c => counts.push(c));

    fakeStompInstance.simulateMessage(
      '/topic/notifications/john.doe',
      sampleNotification
    );

    // Allow microtasks to propagate
    setTimeout(() => {
      expect(counts).toContain(1);
      done();
    });
  });

  it('should map backend "read" field to "isRead" when isRead is undefined', (done) => {
    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    // Backend sends `read` instead of `isRead`
    const backendPayload = { ...sampleNotification, isRead: undefined, read: true };

    service.notifications$.subscribe(notif => {
      expect(notif.isRead).toBeTrue();
      done();
    });

    fakeStompInstance.simulateMessage(
      '/topic/notifications/john.doe',
      backendPayload
    );
  });

  // ─── getNotifications() ──────────────────────────────────────────────────────

  it('getNotifications() should return an empty array initially', () => {
    expect(service.getNotifications()).toEqual([]);
  });

  it('getNotifications() should accumulate received notifications', () => {
    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    fakeStompInstance.simulateMessage('/topic/notifications/john.doe', sampleNotification);
    fakeStompInstance.simulateMessage('/topic/notifications/john.doe', {
      ...sampleNotification, id: 'n2', title: 'Second'
    });

    const all = service.getNotifications();
    // unshift means most-recent is first
    expect(all.length).toBe(2);
    expect(all[0].title).toBe('Second');
    expect(all[1].title).toBe(sampleNotification.title);
  });

  // ─── markAllAsRead() ─────────────────────────────────────────────────────────

  it('markAllAsRead() should reset unreadCount$ to zero', () => {
    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    fakeStompInstance.simulateMessage('/topic/notifications/john.doe', sampleNotification);
    fakeStompInstance.simulateMessage('/topic/notifications/john.doe', { ...sampleNotification, id: 'n2' });

    let lastCount = -1;
    service.unreadCount$.subscribe(c => (lastCount = c));

    service.markAllAsRead();
    expect(lastCount).toBe(0);
  });

  it('markAllAsRead() should mark every cached notification as read', () => {
    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    fakeStompInstance.simulateMessage('/topic/notifications/john.doe', sampleNotification);
    fakeStompInstance.simulateMessage('/topic/notifications/john.doe', { ...sampleNotification, id: 'n2' });

    service.markAllAsRead();

    service.getNotifications().forEach(n => {
      expect(n.isRead).toBeTrue();
    });
  });

  // ─── Disconnect on logout ────────────────────────────────────────────────────

  it('should call stompClient.deactivate when authState$ emits false after login', () => {
    authStateSubject.next(true);  // connect
    authStateSubject.next(false); // logout

    expect(fakeStompInstance.deactivate).toHaveBeenCalledTimes(1);
  });

  // ─── sendManualNotification() ────────────────────────────────────────────────

  it('sendManualNotification() should POST to the notify endpoint', () => {
    const req: NotificationRequest = {
      clientId: 'client-001',
      receiverId: 'john.doe',
      title: 'Manual',
      message: 'Triggered manually',
      type: 'INFO'
    };

    service.sendManualNotification(req).subscribe();

    const httpReq = httpMock.expectOne(`${environment.apiBaseUrl}/communication/notify`);
    expect(httpReq.request.method).toBe('POST');
    expect(httpReq.request.body).toEqual(req);
    httpReq.flush({ success: true });
  });

  // ─── ngOnDestroy ─────────────────────────────────────────────────────────────

  it('ngOnDestroy should call stompClient.disconnect when client is active', () => {
    authStateSubject.next(true); // creates the stomp client
    service.ngOnDestroy();
    expect(fakeStompInstance.disconnect).toHaveBeenCalledTimes(1);
  });

  // ─── Edge cases ──────────────────────────────────────────────────────────────

  it('should not activate WebSocket when getUsername returns null', () => {
    loginServiceSpy.getUsername.and.returnValue(null);

    authStateSubject.next(true);

    // activate should NOT have been called because userName is null
    expect(fakeStompInstance.activate).not.toHaveBeenCalled();
  });

  it('should use lowercased username for the topic path', () => {
    loginServiceSpy.getUsername.and.returnValue('JOHN.DOE');

    authStateSubject.next(true);
    fakeStompInstance.triggerConnect();

    expect(
      (fakeStompInstance as any).subscriptions['/topic/notifications/john.doe']
    ).toBeDefined();
  });
});
