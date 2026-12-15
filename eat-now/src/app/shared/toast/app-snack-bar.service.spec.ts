import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { AppSnackBar, inferToastType } from './app-snack-bar.service';
import { ToastComponent } from './toast.component';

describe('inferToastType', () => {
  it('uses an explicit panelClass first', () => {
    expect(inferToastType('Branch added!', ['success-snackbar'])).toBe('SUCCESS');
    expect(inferToastType('Saved successfully', 'error-snackbar')).toBe('ERROR');
    expect(inferToastType('Heads up', ['warn-snackbar'])).toBe('WARN');
  });

  it('reads failures as errors, even when they mention success words', () => {
    expect(inferToastType('Failed to send OTP')).toBe('ERROR');
    expect(inferToastType('Access Denied: You do not have permission to view this page.')).toBe('ERROR');
    expect(inferToastType('Branch ID not found.')).toBe('ERROR');
  });

  it('reads completed actions as success', () => {
    expect(inferToastType('Email verified successfully!')).toBe('SUCCESS');
    expect(inferToastType('Room details saved')).toBe('SUCCESS');
  });

  it('reads prompts as warnings and everything else as info', () => {
    expect(inferToastType('Please enter a valid email address first')).toBe('WARN');
    expect(inferToastType('Delete functionality coming soon')).toBe('WARN');
    expect(inferToastType('Your session will refresh shortly')).toBe('INFO');
  });
});

describe('AppSnackBar', () => {
  let snackBar: MatSnackBar;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [NoopAnimationsModule],
      providers: [{ provide: MatSnackBar, useClass: AppSnackBar }]
    });
    snackBar = TestBed.inject(MatSnackBar);
  });

  afterEach(() => snackBar.dismiss());

  it('renders plain open() calls with the shared toast', () => {
    const spy = spyOn(snackBar, 'openFromComponent').and.callThrough();
    snackBar.open('Failed to save', 'Close', { duration: 4000, verticalPosition: 'top' });

    const [component, config] = spy.calls.mostRecent().args;
    expect(component).toBe(ToastComponent);
    expect(config?.data).toEqual({ message: 'Failed to save', type: 'ERROR', duration: 5000 });
    expect(config?.panelClass).toEqual(['zeste-toast-panel']);
    expect(config?.verticalPosition).toBe('bottom');
    expect(config?.horizontalPosition).toBe('center');
  });

  it('keeps every toast for 5 seconds, whatever the caller asked for', () => {
    const spy = spyOn(snackBar, 'openFromComponent').and.callThrough();
    snackBar.open('Saved', 'Close', { duration: 2000 });
    expect(spy.calls.mostRecent().args[1]?.duration).toBe(5000);
  });
});
