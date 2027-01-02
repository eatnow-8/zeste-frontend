import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { EMPTY, of, throwError } from 'rxjs';
import { ConfirmService } from '../../../shared/services/confirm.service';

import { ExpensesManagementModalComponent, EXPENSE_CATEGORIES } from './expenses-management-modal.component';
import { ApiService } from '../../../common-library/services/api.service';
import { FinancialTransactionService } from '../../../shared/services/financial-transaction.service';
import { FinancialTransaction } from '../financial-transaction.model';

describe('ExpensesManagementModalComponent', () => {
  let component: ExpensesManagementModalComponent;
  let fixture: ComponentFixture<ExpensesManagementModalComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ExpensesManagementModalComponent>>;
  let apiSpy: jasmine.SpyObj<ApiService>;
  let txSpy: jasmine.SpyObj<FinancialTransactionService>;

  const existing = {
    id: 'EXP001',
    narration: 'Power Bill',
    category: 'ELECTRICITY_BILL',
    amount: 1200,
    transactionDate: '2026-01-15',
    paymentMode: 'UPI',
    partyType: 'VENDOR',
    partyName: 'TSSPDCL',
    referenceId: 'R-1'
  } as FinancialTransaction;

  async function setup(data: unknown): Promise<void> {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close', 'backdropClick', 'keydownEvents']);
    dialogRefSpy.backdropClick.and.returnValue(EMPTY);
    dialogRefSpy.keydownEvents.and.returnValue(EMPTY);
    apiSpy = jasmine.createSpyObj('ApiService', ['openSnackBar']);
    txSpy = jasmine.createSpyObj('FinancialTransactionService', ['create', 'update']);

    await TestBed.configureTestingModule({
      declarations: [ExpensesManagementModalComponent],
      imports: [FormsModule, NoopAnimationsModule],
      providers: [
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: ApiService, useValue: apiSpy },
        { provide: ConfirmService, useValue: { confirm: () => of(true) } },
        { provide: FinancialTransactionService, useValue: txSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(ExpensesManagementModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function fillValid(): void {
    component.expense.narration = '  Plumbing  ';
    component.expense.category = 'MAINTENANCE_EXPENSE';
    component.expense.amount = 500;
    component.expense.paymentMode = 'CASH';
    component.expense.date = new Date();
  }

  describe('create mode', () => {
    beforeEach(async () => setup({ expense: null }));

    it('should create in create mode with the expense categories', () => {
      expect(component).toBeTruthy();
      expect(component.isEditMode).toBeFalse();
      expect(component.categories).toEqual(EXPENSE_CATEGORIES);
    });

    it('should close with null on cancel', () => {
      component.onCancel();
      expect(dialogRefSpy.close).toHaveBeenCalledWith(null);
    });

    it('should require a description', () => {
      component.onSave();
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Description is required.', 'WARN');
      expect(txSpy.create).not.toHaveBeenCalled();
    });

    it('should require a positive amount when creating', () => {
      fillValid();
      component.expense.amount = 0;
      component.onSave();
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Amount must be greater than zero.', 'WARN');
      expect(txSpy.create).not.toHaveBeenCalled();
    });

    it('should refuse more than 2 decimals', () => {
      fillValid();
      component.expense.amount = 10.555;
      component.onSave();
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Amount can have at most 2 decimals.', 'WARN');
      expect(txSpy.create).not.toHaveBeenCalled();
    });

    it('should require a payment method', () => {
      fillValid();
      component.expense.paymentMode = '';
      component.onSave();
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Payment method is required.', 'WARN');
    });

    it('should create an EXPENSE with a local yyyy-MM-dd date and close with the result', () => {
      fillValid();
      txSpy.create.and.returnValue(of({ success: true, message: '', data: { id: 'EXP9' } } as any));
      component.onSave();
      expect(txSpy.create).toHaveBeenCalledWith(jasmine.objectContaining({
        transactionType: 'EXPENSE',
        category: 'MAINTENANCE_EXPENSE',
        amount: 500,
        transactionDate: jasmine.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        paymentMode: 'CASH',
        referenceType: 'MANUAL_ENTRY',
        narration: 'Plumbing'
      }));
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Expense added successfully.', 'SUCCESS');
      expect(dialogRefSpy.close).toHaveBeenCalledWith({ id: 'EXP9' });
      expect(component.isSaving).toBeFalse();
    });

    it('should stay open when the create call fails', () => {
      fillValid();
      txSpy.create.and.returnValue(throwError(() => new Error('boom')));
      component.onSave();
      expect(dialogRefSpy.close).not.toHaveBeenCalled();
      expect(component.isSaving).toBeFalse();
    });
  });

  describe('edit mode', () => {
    beforeEach(async () => setup({ expense: existing }));

    it('should prefill the form from the existing expense', () => {
      expect(component.isEditMode).toBeTrue();
      expect(component.expense.narration).toBe('Power Bill');
      expect(component.expense.category).toBe('ELECTRICITY_BILL');
      expect(component.expense.paymentMode).toBe('UPI');
      expect(component.expense.date).toEqual(new Date('2026-01-15'));
    });

    it('should update only the editable fields', () => {
      txSpy.update.and.returnValue(of({ success: true, message: '', data: existing } as any));
      component.expense.narration = 'Power Bill Jan';
      component.onSave();
      expect(txSpy.update).toHaveBeenCalledWith({
        id: 'EXP001',
        category: 'ELECTRICITY_BILL',
        customCategory: '',
        narration: 'Power Bill Jan',
        paymentMode: 'UPI',
        referenceId: 'R-1'
      });
      expect(apiSpy.openSnackBar).toHaveBeenCalledWith('Expense updated successfully.', 'SUCCESS');
      expect(dialogRefSpy.close).toHaveBeenCalledWith(existing);
    });
  });

  it('should keep a legacy category selectable in edit mode', async () => {
    await setup({ expense: { ...existing, category: 'RENT_COLLECTION' } });
    expect(component.categories).toContain('RENT_COLLECTION' as never);
  });
});
