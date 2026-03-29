import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ToastComponent, ToastData } from './toast.component';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';

describe('ToastComponent', () => {
  let component: ToastComponent;
  let fixture: ComponentFixture<ToastComponent>;
  let snackBarRefSpy: jasmine.SpyObj<MatSnackBarRef<ToastComponent>>;

  function createComponent(data: ToastData) {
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

  it('should create', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    expect(component).toBeTruthy();
  });

  it('should start with progress at 100', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    expect(component.progress).toBe(100);
  });

  it('should return "Success" label for SUCCESS type', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    expect(component.typeLabel).toBe('Success');
  });

  it('should return "Error" label for ERROR type', () => {
    createComponent({ message: 'Error msg', type: 'ERROR', duration: 0 });
    expect(component.typeLabel).toBe('Error');
  });

  it('should return "Warning" label for WARN type', () => {
    createComponent({ message: 'Warn', type: 'WARN', duration: 0 });
    expect(component.typeLabel).toBe('Warning');
  });

  it('should return "Info" label for INFO type', () => {
    createComponent({ message: 'Info', type: 'INFO', duration: 0 });
    expect(component.typeLabel).toBe('Info');
  });

  it('should return "Notification" label for NOTIFICATION type', () => {
    createComponent({ message: 'Notif', type: 'NOTIFICATION', duration: 0 });
    expect(component.typeLabel).toBe('Notification');
  });

  it('should return check icon for SUCCESS', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    expect(component.icon).toBe('bi-check-circle-fill');
  });

  it('should return x icon for ERROR', () => {
    createComponent({ message: 'Test', type: 'ERROR', duration: 0 });
    expect(component.icon).toBe('bi-x-circle-fill');
  });

  it('should return bell icon for NOTIFICATION', () => {
    createComponent({ message: 'Test', type: 'NOTIFICATION', duration: 0 });
    expect(component.icon).toBe('bi-bell-fill');
  });

  it('should call snackBarRef.dismiss on dismiss()', () => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 0 });
    component.dismiss();
    expect(snackBarRefSpy.dismiss).toHaveBeenCalled();
  });

  it('should decrement progress over time when duration > 0', fakeAsync(() => {
    createComponent({ message: 'Test', type: 'SUCCESS', duration: 300 });
    tick(150);
    expect(component.progress).toBeLessThan(100);
    tick(300);
  }));
});
