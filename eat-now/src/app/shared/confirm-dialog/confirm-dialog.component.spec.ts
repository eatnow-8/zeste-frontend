import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';

describe('ConfirmDialogComponent', () => {
  let component: ConfirmDialogComponent;
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ConfirmDialogComponent>>;

  const mockData: ConfirmDialogData = {
    title: 'Delete Item',
    message: 'Are you sure you want to delete this item?',
    confirmText: 'Delete',
    cancelText: 'Cancel',
    type: 'danger'
  };

  beforeEach(async () => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    await TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: mockData }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ConfirmDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose dialog data', () => {
    expect(component.data.title).toBe('Delete Item');
    expect(component.data.message).toContain('delete this item');
  });

  it('should return confirmText from data', () => {
    expect(component.confirmText).toBe('Delete');
  });

  it('should return cancelText from data', () => {
    expect(component.cancelText).toBe('Cancel');
  });

  it('should default confirmText to "Confirm" when not provided', () => {
    component.data = { title: 'T', message: 'M' };
    expect(component.confirmText).toBe('Confirm');
  });

  it('should default cancelText to "Cancel" when not provided', () => {
    component.data = { title: 'T', message: 'M' };
    expect(component.cancelText).toBe('Cancel');
  });

  it('should return trash icon for danger type', () => {
    component.data = { ...mockData, type: 'danger' };
    expect(component.icon).toBe('bi-trash3-fill');
  });

  it('should return warning icon for warning type', () => {
    component.data = { ...mockData, type: 'warning' };
    expect(component.icon).toBe('bi-exclamation-triangle-fill');
  });

  it('should return info icon for info type', () => {
    component.data = { ...mockData, type: 'info' };
    expect(component.icon).toBe('bi-info-circle-fill');
  });

  it('should default type to "danger"', () => {
    component.data = { title: 'T', message: 'M' };
    expect(component.type).toBe('danger');
  });

  it('should close dialog with true on confirm', () => {
    component.onConfirm();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
  });

  it('should close dialog with false on cancel', () => {
    component.onCancel();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
  });
});
