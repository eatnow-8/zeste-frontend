import {
  ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit, ViewChild
} from '@angular/core';
import { NgForm } from '@angular/forms';
import { filter } from 'rxjs';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ApiService } from '../../../common-library/services/api.service';
import { FinancialTransactionService } from '../../../shared/services/financial-transaction.service';
import {
  FinancialTransaction,
  FinancialTransactionResponse,
  TransactionCategory,
  PaymentMethodType,
  PartyType
} from '../financial-transaction.model';

interface ExpenseForm {
  narration: string;
  category: TransactionCategory | '';
  customCategory: string;
  amount: number;
  date: Date | null;
  paymentMode: string;
  partyType: PartyType | '';
  partyName: string;
  referenceId: string;
}

/** Expense categories of zestecore ZesteEnums.FinancialCategory. */
export const EXPENSE_CATEGORIES: TransactionCategory[] = [
  'INVENTORY_PURCHASE',
  'SALARY_PAYMENT',
  'ELECTRICITY_BILL',
  'WATER_BILL',
  'INTERNET_BILL',
  'MAINTENANCE_EXPENSE',
  'REFUND',
  'PETTY_CASH',
  'OTHER_EXPENSE',
];

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  INVENTORY_PURCHASE: 'Inventory Purchase',
  SALARY_PAYMENT: 'Salary Payment',
  ELECTRICITY_BILL: 'Electricity Bill',
  WATER_BILL: 'Water Bill',
  INTERNET_BILL: 'Internet Bill',
  MAINTENANCE_EXPENSE: 'Maintenance',
  REFUND: 'Refund',
  PETTY_CASH: 'Petty Cash',
  OTHER_EXPENSE: 'Other Expense',
};

@Component({
  selector: 'app-expenses-management-modal',
  templateUrl: './expenses-management-modal.component.html',
  styleUrls: ['./expenses-management-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExpensesManagementModalComponent implements OnInit {

  @ViewChild('expenseForm') private form?: NgForm;

  /** The picker limits; the server refuses the same range. */
  readonly minDate = new Date(2000, 0, 1);
  readonly maxDate = new Date(new Date().getFullYear() + 1, new Date().getMonth(), new Date().getDate());

  isEditMode = false;
  isSaving = false;

  categories: TransactionCategory[] = [...EXPENSE_CATEGORIES];

  categoryLabels: Record<string, string> = { ...EXPENSE_CATEGORY_LABELS };

  paymentMethods: PaymentMethodType[] = [
    'CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'CREDIT_CARD', 'DEBIT_CARD', 'ONLINE'
  ];

  paymentMethodLabels: Record<string, string> = {
    CASH: 'Cash',
    BANK_TRANSFER: 'Bank Transfer',
    CHEQUE: 'Cheque',
    UPI: 'UPI',
    CREDIT_CARD: 'Credit Card',
    DEBIT_CARD: 'Debit Card',
    ONLINE: 'Online',
  };

  partyTypes: PartyType[] = ['VENDOR', 'STAFF', 'OTHER'];
  partyTypeLabels: Record<string, string> = {
    VENDOR: 'Vendor',
    STAFF: 'Staff',
    TENANT: 'Tenant',
    HOSTEL: 'Hostel',
    BANK: 'Bank',
    OTHER: 'Other',
  };

  expense: ExpenseForm = {
    narration: '',
    category: '',
    customCategory: '',
    amount: 0,
    date: new Date(),
    paymentMode: '',
    partyType: '',
    partyName: '',
    referenceId: '',
  };

  private existingId?: string;

  constructor(
    public dialogRef: MatDialogRef<ExpensesManagementModalComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private apiService: ApiService,
    private financialTxService: FinancialTransactionService,
    private cdr: ChangeDetectorRef,
    private confirm: ConfirmService
  ) {
    const existing: FinancialTransaction | null = data?.expense ?? null;
    if (existing) {
      this.isEditMode = true;
      this.existingId = existing.id;
      this.expense = {
        narration: existing.narration ?? '',
        category: existing.category ?? '',
        customCategory: existing.customCategory ?? '',
        amount: existing.amount ?? 0,
        date: existing.transactionDate ? new Date(existing.transactionDate) : null,
        paymentMode: existing.paymentMode ?? '',
        partyType: existing.partyType ?? '',
        partyName: existing.partyName ?? '',
        referenceId: existing.referenceId ?? '',
      };
      // Keep a legacy / income category selectable so the edit form shows it.
      if (existing.category && !this.categories.includes(existing.category)) {
        this.categories = [...this.categories, existing.category];
      }
    }

    if (data?.categoryLabels) this.categoryLabels = { ...this.categoryLabels, ...data.categoryLabels };
    if (data?.paymentMethodLabels) this.paymentMethodLabels = { ...this.paymentMethodLabels, ...data.paymentMethodLabels };
  }

  ngOnInit(): void {
    // The dialog is opened with disableClose: outside click and Escape go through the same question as Cancel.
    this.dialogRef.backdropClick().subscribe(() => this.onCancel());
    this.dialogRef.keydownEvents().pipe(filter(e => e.key === 'Escape')).subscribe(() => this.onCancel());
  }

  onCancel(): void {
    if (!this.form?.dirty) {
      this.dialogRef.close(null);
      return;
    }
    this.confirm.confirm('Discard changes?', 'What you typed will be lost.', { confirmText: 'Discard', type: 'warning' })
      .subscribe(ok => { if (ok) this.dialogRef.close(null); });
  }

  /** Reverses a wrong expense; the server keeps both entries as the record of it. */
  onVoid(): void {
    if (!this.existingId) return;
    const id = this.existingId;
    this.confirm.confirm('Cancel this expense?',
      'A reversal of the same amount is recorded and the expense is marked Cancelled. This cannot be undone.',
      { confirmText: 'Cancel expense', cancelText: 'Keep', type: 'danger' })
      .subscribe(ok => {
        if (!ok) return;
        this.isSaving = true;
        this.cdr.markForCheck();
        this.financialTxService.cancel(id).subscribe(this.afterSave('Expense cancelled.'));
      });
  }

  private afterSave(okMsg: string) {
    return {
      next: (res: FinancialTransactionResponse) => {
        this.isSaving = false;
        if (res?.success) {
          this.apiService.openSnackBar(okMsg, 'SUCCESS');
          this.dialogRef.close(res.data);
        } else {
          // Backend message is already toasted by the global interceptor.
          this.cdr.markForCheck();
        }
      },
      error: () => {
        this.isSaving = false;
        this.cdr.markForCheck();
      }
    };
  }

  /** Local date as yyyy-MM-dd (LocalDate on the backend); avoids the UTC shift of toISOString(). */
  private toLocalDate(d: Date | null): string | undefined {
    if (!d) return undefined;
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  }

  onSave(): void {
    if (!this.expense.narration?.trim()) {
      this.apiService.openSnackBar('Description is required.', 'WARN');
      return;
    }
    if (!this.expense.category) {
      this.apiService.openSnackBar('Category is required.', 'WARN');
      return;
    }
    if (!this.isEditMode && (!this.expense.amount || this.expense.amount <= 0)) {
      this.apiService.openSnackBar('Amount must be greater than zero.', 'WARN');
      return;
    }
    if (!this.isEditMode && !/^\d+(\.\d{1,2})?$/.test(String(this.expense.amount))) {
      this.apiService.openSnackBar('Amount can have at most 2 decimals.', 'WARN');
      return;
    }
    const date = this.expense.date;
    if (!this.isEditMode && (!date || date < this.minDate || date > this.maxDate)) {
      this.apiService.openSnackBar(date ? 'Enter a date between 2000 and one year from today.' : 'Date is required.', 'WARN');
      return;
    }
    if (!this.expense.paymentMode) {
      this.apiService.openSnackBar('Payment method is required.', 'WARN');
      return;
    }

    const now = new Date();
    const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    // Unusual but possible (an old bill, a post-dated cheque): ask, the date cannot be changed later.
    if (!this.isEditMode && date && (date > now || date < yearAgo)) {
      this.confirm.confirm('Check the date', `The date is ${date > now ? 'in the future' : 'more than a year old'} and cannot be changed later. Save it?`,
        { confirmText: 'Save', type: 'warning' }).subscribe(ok => { if (ok) this.save(); });
      return;
    }
    this.save();
  }

  private save(): void {
    this.isSaving = true;
    this.cdr.markForCheck();

    if (this.isEditMode && this.existingId) {
      // zestecore update only changes category, customCategory, narration, paymentMode and referenceId.
      this.financialTxService.update({
        id: this.existingId,
        category: this.expense.category as TransactionCategory,
        customCategory: (this.expense.customCategory ?? '').trim(), // '' removes it
        narration: this.expense.narration.trim(),
        paymentMode: this.expense.paymentMode,
        referenceId: (this.expense.referenceId ?? '').trim(),
      }).subscribe(this.afterSave('Expense updated successfully.'));
    } else {
      const referenceId = this.expense.referenceId?.trim();
      const payload: Partial<FinancialTransaction> = {
        transactionType: 'EXPENSE',
        category: this.expense.category as TransactionCategory,
        customCategory: this.expense.customCategory?.trim() || undefined,
        amount: this.expense.amount,
        transactionDate: this.toLocalDate(this.expense.date),
        paymentMode: this.expense.paymentMode,
        partyType: this.expense.partyType ? (this.expense.partyType as PartyType) : undefined,
        partyName: this.expense.partyName?.trim() || undefined,
        referenceType: 'MANUAL_ENTRY',
        referenceId: referenceId || undefined,
        narration: this.expense.narration.trim(),
      };
      this.financialTxService.create(payload).subscribe(this.afterSave('Expense added successfully.'));
    }
  }
}
