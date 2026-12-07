import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastComponent, ToastData } from './toast.component';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';

describe('ToastComponent', () => {
  let component: ToastComponent;
  let fixture: ComponentFixture<ToastComponent>;
  let snackBarRefSpy: jasmine.SpyObj<MatSnackBarRef<ToastComponent>>;

  function createComponent(data: ToastData): void {
    snackBarRefSpy = jasmine.createSpyObj('MatSnackBarRef', ['dismiss']);

    TestBed.configureTestingModule({
      imports: [ToastComponent],
      providers: [
        { provide: MatSnackBarRef, useValue: snackBarRefSpy },
        { provide: MAT_SNACK_BAR_DATA, useValue: data }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ToastComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => TestBed.resetTestingModule());

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should create the component', () => {
    createComponent({ message: 'Test message', type: 'SUCCESS', duration: 0 });
    expect(component).toBeTruthy();
  });

  // ── Initial state ─────────────────────────────────────────────────────────

  it('should have no countdown for a sticky toast (duration 0)', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    expect(component.countdownMs).toBeNull();
  });

  it('should expose injected data via data property', () => {
    const data: ToastData = { message: 'Hello', type: 'INFO', duration: 3000 };
    createComponent(data);
    expect(component.data).toEqual(data);
  });

  it('should expose injected snackBarRef', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    expect(component.snackBarRef).toBe(snackBarRefSpy);
  });

  // ── typeLabel getter ──────────────────────────────────────────────────────

  it('should return "Success" for SUCCESS type', () => {
    createComponent({ message: 'OK', type: 'SUCCESS', duration: 0 });
    expect(component.typeLabel).toBe('Success');
  });

  it('should return "Error" for ERROR type', () => {
    createComponent({ message: 'Fail', type: 'ERROR', duration: 0 });
    expect(component.typeLabel).toBe('Error');
  });

  it('should return "Warning" for WARN type', () => {
    createComponent({ message: 'Careful', type: 'WARN', duration: 0 });
    expect(component.typeLabel).toBe('Warning');
  });

  it('should return "Info" for INFO type', () => {
    createComponent({ message: 'FYI', type: 'INFO', duration: 0 });
    expect(component.typeLabel).toBe('Info');
  });

  it('should return "Notification" for NOTIFICATION type', () => {
    createComponent({ message: 'Alert', type: 'NOTIFICATION', duration: 0 });
    expect(component.typeLabel).toBe('Notification');
  });

  it('should return "" for an unrecognized type', () => {
    createComponent({ message: 'Unknown', type: 'SUCCESS', duration: 0 });
    // Temporarily override type to test the default case
    (component.data as any).type = 'UNKNOWN';
    expect(component.typeLabel).toBe('');
  });

  // ── icon getter ───────────────────────────────────────────────────────────

  it('should return "bi-check-circle-fill" for SUCCESS type', () => {
    createComponent({ message: 'OK', type: 'SUCCESS', duration: 0 });
    expect(component.icon).toBe('bi-check-circle-fill');
  });

  it('should return "bi-x-circle-fill" for ERROR type', () => {
    createComponent({ message: 'Fail', type: 'ERROR', duration: 0 });
    expect(component.icon).toBe('bi-x-circle-fill');
  });

  it('should return "bi-exclamation-triangle-fill" for WARN type', () => {
    createComponent({ message: 'Careful', type: 'WARN', duration: 0 });
    expect(component.icon).toBe('bi-exclamation-triangle-fill');
  });

  it('should return "bi-info-circle-fill" for INFO type', () => {
    createComponent({ message: 'FYI', type: 'INFO', duration: 0 });
    expect(component.icon).toBe('bi-info-circle-fill');
  });

  it('should return "bi-bell-fill" for NOTIFICATION type', () => {
    createComponent({ message: 'Alert', type: 'NOTIFICATION', duration: 0 });
    expect(component.icon).toBe('bi-bell-fill');
  });

  it('should return "bi-info-circle-fill" for unknown type via icon getter', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    (component.data as any).type = 'UNKNOWN';
    expect(component.icon).toBe('bi-info-circle-fill');
  });

  // ── dismiss() ─────────────────────────────────────────────────────────────

  it('should call snackBarRef.dismiss() on dismiss()', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    component.dismiss();
    expect(snackBarRefSpy.dismiss).toHaveBeenCalledTimes(1);
  });

  it('should dismiss exactly once per dismiss() call', () => {
    createComponent({ message: 'Test', type: 'ERROR', duration: 0 });
    component.dismiss();
    component.dismiss();
    expect(snackBarRefSpy.dismiss).toHaveBeenCalledTimes(2);
  });

  // ── Progress bar (CSS animation) ───────────────────────────────────────────

  function progressBar(): HTMLElement {
    return fixture.nativeElement.querySelector('.toast-progress');
  }

  it('should not animate the progress bar when duration is 0', () => {
    createComponent({ message: 'Test', type: 'INFO', duration: 0 });
    expect(progressBar().classList).not.toContain('counting');
    expect(progressBar().style.animationDuration).toBe('');
  });

  it('should animate the progress bar over the toast duration', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 3000 });
    expect(component.countdownMs).toBe(3000);
    expect(progressBar().classList).toContain('counting');
    expect(progressBar().style.animationDuration).toBe('3000ms');
  });
});
