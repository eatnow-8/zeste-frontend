import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('ConfirmDialogComponent', () => {
  let component: ConfirmDialogComponent;
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ConfirmDialogComponent>>;

  const fullMockData: ConfirmDialogData = {
    title: 'Delete Item',
    message: 'Are you sure you want to delete this item?',
    confirmText: 'Delete',
    cancelText: 'Cancel',
    type: 'danger'
  };

  function setup(data: ConfirmDialogData = fullMockData): void {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: data }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => TestBed.resetTestingModule());

  // ── Creation ──────────────────────────────────────────────────────────────

  it('should create the component', () => {
    setup();
    expect(component).toBeTruthy();
  });

  // ── Data injection ────────────────────────────────────────────────────────

  it('should expose the injected dialog data', () => {
    setup();
    expect(component.data.title).toBe('Delete Item');
    expect(component.data.message).toBe('Are you sure you want to delete this item?');
  });

  it('should store a reference to the injected MatDialogRef', () => {
    setup();
    expect(component.dialogRef).toBe(dialogRefSpy);
  });

  // ── confirmText getter ────────────────────────────────────────────────────

  it('should return confirmText from data when provided', () => {
    setup(fullMockData);
    expect(component.confirmText).toBe('Delete');
  });

  it('should default confirmText to "Confirm" when not provided in data', () => {
    setup({ title: 'T', message: 'M' });
    expect(component.confirmText).toBe('Confirm');
  });

  it('should default confirmText to "Confirm" when data.confirmText is undefined', () => {
    setup({ title: 'T', message: 'M', confirmText: undefined });
    expect(component.confirmText).toBe('Confirm');
  });

  // ── cancelText getter ─────────────────────────────────────────────────────

  it('should return cancelText from data when provided', () => {
    setup(fullMockData);
    expect(component.cancelText).toBe('Cancel');
  });

  it('should default cancelText to "Cancel" when not provided in data', () => {
    setup({ title: 'T', message: 'M' });
    expect(component.cancelText).toBe('Cancel');
  });

  it('should use custom cancelText when provided', () => {
    setup({ ...fullMockData, cancelText: 'No, keep it' });
    expect(component.cancelText).toBe('No, keep it');
  });

  // ── type getter ───────────────────────────────────────────────────────────

  it('should return "danger" type when specified in data', () => {
    setup({ ...fullMockData, type: 'danger' });
    expect(component.type).toBe('danger');
  });

  it('should return "warning" type when specified in data', () => {
    setup({ ...fullMockData, type: 'warning' });
    expect(component.type).toBe('warning');
  });

  it('should return "info" type when specified in data', () => {
    setup({ ...fullMockData, type: 'info' });
    expect(component.type).toBe('info');
  });

  it('should default type to "danger" when not provided in data', () => {
    setup({ title: 'T', message: 'M' });
    expect(component.type).toBe('danger');
  });

  // ── icon getter ───────────────────────────────────────────────────────────

  it('should return trash icon "bi-trash3-fill" for danger type', () => {
    setup({ ...fullMockData, type: 'danger' });
    expect(component.icon).toBe('bi-trash3-fill');
  });

  it('should return warning icon "bi-exclamation-triangle-fill" for warning type', () => {
    setup({ ...fullMockData, type: 'warning' });
    expect(component.icon).toBe('bi-exclamation-triangle-fill');
  });

  it('should return info icon "bi-info-circle-fill" for info type', () => {
    setup({ ...fullMockData, type: 'info' });
    expect(component.icon).toBe('bi-info-circle-fill');
  });

  it('should return trash icon "bi-trash3-fill" when type defaults to danger', () => {
    setup({ title: 'T', message: 'M' });
    expect(component.icon).toBe('bi-trash3-fill');
  });

  // ── onConfirm ─────────────────────────────────────────────────────────────

  it('should close the dialog with true when onConfirm() is called', () => {
    setup();
    component.onConfirm();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
    expect(dialogRefSpy.close).toHaveBeenCalledTimes(1);
  });

  // ── onCancel ──────────────────────────────────────────────────────────────

  it('should close the dialog with false when onCancel() is called', () => {
    setup();
    component.onCancel();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
    expect(dialogRefSpy.close).toHaveBeenCalledTimes(1);
  });

  it('onConfirm and onCancel should not be confused — each passes correct value', () => {
    setup();
    component.onConfirm();
    expect(dialogRefSpy.close).not.toHaveBeenCalledWith(false);

    dialogRefSpy.close.calls.reset();
    component.onCancel();
    expect(dialogRefSpy.close).not.toHaveBeenCalledWith(true);
  });

  // ── title and message rendering ───────────────────────────────────────────

  it('should correctly display title and message from injected data', () => {
    setup({ title: 'Archive Record', message: 'This action cannot be undone.', type: 'warning' });
    expect(component.data.title).toBe('Archive Record');
    expect(component.data.message).toBe('This action cannot be undone.');
  });

  // ── edge case: all optional fields provided ───────────────────────────────

  it('should use all provided optional fields without falling back to defaults', () => {
    const custom: ConfirmDialogData = {
      title: 'Custom Title',
      message: 'Custom message',
      confirmText: 'Yes, do it',
      cancelText: 'Abort',
      type: 'info'
    };
    setup(custom);
    expect(component.confirmText).toBe('Yes, do it');
    expect(component.cancelText).toBe('Abort');
    expect(component.type).toBe('info');
    expect(component.icon).toBe('bi-info-circle-fill');
  });
});
