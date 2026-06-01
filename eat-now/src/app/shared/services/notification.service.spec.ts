import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import {
  HttpClientTestingModule,
  HttpTestingController
} from '@angular/common/http/testing';
import { BehaviorSubject } from 'rxjs';

import { NotificationService } from './notification.service';
import { LoginService } from '../../auth/login.service';
import { Notification, NotificationRequest } from '../models/notification.model';
import { environment } from '../../../environments/environment';

// ── WebSocket mock ─────────────────────────────────────────────────────────────

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  readyState: number = WebSocket.CONNECTING;
  onopen:    ((e: Event) => void) | null = null;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror:   ((e: Event) => void) | null = null;
  onclose:   ((e: CloseEvent) => void) | null = null;

  constructor(public url: string) {
    MockWebSocket.instances.push(this);
  }

  close = jasmine.createSpy('close');

  /** Helper: simulate a successful open */
  triggerOpen(): void {
    this.readyState = WebSocket.OPEN;
    if (this.onopen) this.onopen(new Event('open'));
  }

  /** Helper: simulate an incoming JSON message */
  triggerMessage(payload: object): void {
    const event = new MessageEvent('message', { data: JSON.stringify(payload) });
    if (this.onmessage) this.onmessage(event);
  }

  /** Helper: simulate a close event */
  triggerClose(code = 1000): void {
    this.readyState = WebSocket.CLOSED;
    const event = new CloseEvent('close', { code, wasClean: code === 1000 });
    if (this.onclose) this.onclose(event);
  }

  /** Helper: simulate an error */
  triggerError(): void {
    if (this.onerror) this.onerror(new Event('error'));
  }
}

// ── Suite ──────────────────────────────────────────────────────────────────────

describe('NotificationService', () => {
  let service: NotificationService;
  let httpMock: HttpTestingController;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let authStateSubject: BehaviorSubject<boolean>;
  let originalWebSocket: typeof WebSocket;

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

  beforeEach(() => {
    MockWebSocket.instances = [];
    authStateSubject = new BehaviorSubject<boolean>(false);

    loginServiceSpy = jasmine.createSpyObj<LoginService>(
      'LoginService',
      ['getUsername'],
      { authState$: authStateSubject.asObservable() }
    );
    loginServiceSpy.getUsername.and.returnValue('john.doe');

    // Replace browser WebSocket with our mock
    originalWebSocket = (window as any).WebSocket;
    (window as any).WebSocket = MockWebSocket;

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
    (window as any).WebSocket = originalWebSocket;
    httpMock.verify();
    service.ngOnDestroy();
  });

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  // ── Public observables ────────────────────────────────────────────────────

  it('should expose notifications$ observable', () => {
    expect(service.notifications$).toBeDefined();
  });

  it('should expose unreadCount$ observable', () => {
    expect(service.unreadCount$).toBeDefined();
  });

  it('should initialize unreadCount$ to 0', (done) => {
    service.unreadCount$.subscribe(count => {
      expect(count).toBe(0);
      done();
    });
  });

  // ── WebSocket connection lifecycle ────────────────────────────────────────

  it('should create a WebSocket when authState$ emits true', () => {
    authStateSubject.next(true);
    expect(MockWebSocket.instances.length).toBe(1);
  });

  it('should NOT create a WebSocket when authState$ emits false', () => {
    authStateSubject.next(false);
    expect(MockWebSocket.instances.length).toBe(0);
  });

  it('should NOT connect when getUsername() returns null', () => {
    loginServiceSpy.getUsername.and.returnValue(null);
    authStateSubject.next(true);
    expect(MockWebSocket.instances.length).toBe(0);
  });

  it('should include username as query param in the WebSocket URL', () => {
    authStateSubject.next(true);
    expect(MockWebSocket.instances.length).toBe(1);
    expect(MockWebSocket.instances[0].url).toContain('username=john.doe');
  });

  it('should not create a second WebSocket if one is already OPEN', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    // Simulate another login event — should not create a new socket
    authStateSubject.next(true);
    expect(MockWebSocket.instances.length).toBe(1);
  });

  it('should close the WebSocket when authState$ emits false after login', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    authStateSubject.next(false);
    expect(ws.close).toHaveBeenCalled();
  });

  it('should clear userName when logged out', () => {
    authStateSubject.next(true);
    authStateSubject.next(false);
    expect((service as any).userName).toBeNull();
  });

  // ── Reconnect behaviour ───────────────────────────────────────────────────

  it('should schedule a reconnect when WebSocket closes unexpectedly', fakeAsync(() => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.onclose = ws.onclose; // keep the close handler intact
    ws.triggerClose(1006); // abnormal closure
    tick(5000);
    // A second WebSocket should have been created after 5s
    expect(MockWebSocket.instances.length).toBe(2);
    // Clean up any pending timers
    MockWebSocket.instances[1].triggerOpen();
    discardAllTimers();
  }));

  it('should NOT reconnect when the service is destroyed', fakeAsync(() => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    service.ngOnDestroy();
    ws.triggerClose(1006);
    tick(5000);
    // Still only 1 WebSocket — reconnect was prevented
    expect(MockWebSocket.instances.length).toBe(1);
  }));

  // ── Incoming notification handling ────────────────────────────────────────

  it('should emit incoming notification on notifications$', (done) => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    service.notifications$.subscribe(notif => {
      expect(notif.title).toBe(sampleNotification.title);
      expect(notif.type).toBe('INFO');
      done();
    });

    ws.triggerMessage(sampleNotification);
  });

  it('should increment unreadCount$ on each incoming notification', (done) => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    const counts: number[] = [];
    service.unreadCount$.subscribe(c => counts.push(c));

    ws.triggerMessage(sampleNotification);

    setTimeout(() => {
      expect(counts).toContain(1);
      done();
    });
  });

  it('should store notification in internal list', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    ws.triggerMessage(sampleNotification);
    expect(service.getNotifications().length).toBe(1);
  });

  it('should prepend new notifications (most recent first)', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    ws.triggerMessage({ ...sampleNotification, id: 'n1', title: 'First' });
    ws.triggerMessage({ ...sampleNotification, id: 'n2', title: 'Second' });

    const all = service.getNotifications();
    expect(all[0].title).toBe('Second');
    expect(all[1].title).toBe('First');
  });

  it('should map backend "read" field to "isRead" when isRead is undefined', (done) => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    const backendPayload = { ...sampleNotification, isRead: undefined, read: true };

    service.notifications$.subscribe(notif => {
      expect(notif.isRead).toBeTrue();
      done();
    });

    ws.triggerMessage(backendPayload);
  });

  it('should default isRead to false when neither isRead nor read is provided', (done) => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    const backendPayload = { ...sampleNotification };
    delete (backendPayload as any).isRead;

    service.notifications$.subscribe(notif => {
      expect(notif.isRead).toBeFalse();
      done();
    });

    ws.triggerMessage(backendPayload);
  });

  // ── getNotifications() ────────────────────────────────────────────────────

  it('getNotifications() should return empty array initially', () => {
    expect(service.getNotifications()).toEqual([]);
  });

  it('getNotifications() should accumulate multiple received notifications', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    ws.triggerMessage({ ...sampleNotification, id: 'n1' });
    ws.triggerMessage({ ...sampleNotification, id: 'n2' });
    ws.triggerMessage({ ...sampleNotification, id: 'n3' });

    expect(service.getNotifications().length).toBe(3);
  });

  // ── markAllAsRead() ───────────────────────────────────────────────────────

  it('markAllAsRead() should reset unreadCount$ to zero', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    ws.triggerMessage(sampleNotification);
    ws.triggerMessage({ ...sampleNotification, id: 'n2' });

    let lastCount = -1;
    service.unreadCount$.subscribe(c => (lastCount = c));

    service.markAllAsRead();
    expect(lastCount).toBe(0);
  });

  it('markAllAsRead() should mark all cached notifications as isRead = true', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();

    ws.triggerMessage(sampleNotification);
    ws.triggerMessage({ ...sampleNotification, id: 'n2' });

    service.markAllAsRead();

    service.getNotifications().forEach(n => {
      expect(n.isRead).toBeTrue();
    });
  });

  it('markAllAsRead() should not throw when notifications list is empty', () => {
    expect(() => service.markAllAsRead()).not.toThrow();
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
      clientId: 'c1',
      receiverId: 'u1',
      title: 'Fail',
      message: 'Should fail',
      type: 'ERROR'
    };

    let errorReceived = false;
    service.sendManualNotification(req).subscribe({
      error: () => { errorReceived = true; }
    });

    httpMock.expectOne(`${environment.apiBaseUrl}/communication/notify`).error(
      new ErrorEvent('Network error')
    );
    expect(errorReceived).toBeTrue();
  });

  // ── ngOnDestroy ───────────────────────────────────────────────────────────

  it('ngOnDestroy() should close the WebSocket', () => {
    authStateSubject.next(true);
    const ws = MockWebSocket.instances[0];
    ws.triggerOpen();
    service.ngOnDestroy();
    expect(ws.close).toHaveBeenCalled();
  });

  it('ngOnDestroy() should not throw when there is no open connection', () => {
    expect(() => service.ngOnDestroy()).not.toThrow();
  });

  it('ngOnDestroy() should set isDestroyed flag to prevent reconnects', () => {
    service.ngOnDestroy();
    expect((service as any).isDestroyed).toBeTrue();
  });
});

// Helper to safely discard any pending async timers in fakeAsync
function discardAllTimers(): void {
  try {
    // If using fakeAsync, flush all pending timers
    tick(0);
  } catch { /* not in fakeAsync zone */ }
}
