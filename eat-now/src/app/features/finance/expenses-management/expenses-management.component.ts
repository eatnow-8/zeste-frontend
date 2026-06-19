import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ExpensesManagementModalComponent } from '../expenses-management-modal/expenses-management-modal.component';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { FinancialTransactionService } from '../../../shared/services/financial-transaction.service';
import { FinancialTransaction, TransactionCategory, TransactionPreference } from '../financial-transaction.model';
import { ApiService } from '../../../common-library/services/api.service';

@Component({
  selector: 'app-expenses-management',
  templateUrl: './expenses-management.component.html',
  styleUrl: './expenses-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExpensesManagementComponent implements OnInit, OnDestroy {
  public selectedCategoryFilter: TransactionCategory | 'All' = 'All';
  public searchText: string = '';

  private searchSubject = new Subject<string>();
  private subscriptions = new Subscription();

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalItems = 0;
  public loading = false;
  public hasActiveFilters = false;

  public expenses: FinancialTransaction[] = [];

  public displayedColumns: string[] = ['title', 'category', 'amount', 'date', 'paymentMethod', 'partyName', 'actions'];

  public categories: TransactionCategory[] = [
    'INVENTORY_PURCHASE',
    'SALARY_PAYMENT',
    'UTILITY_BILL',
    'MAINTENANCE',
    'SUPPLIES',
    'TRANSPORT',
    'MARKETING',
    'INSURANCE',
    'TAXES',
    'OTHER_EXPENSE',
  ];

  public categoryLabels: Record<string, string> = {
    INVENTORY_PURCHASE: 'Inventory Purchase',
    SALARY_PAYMENT: 'Salary Payment',
    RENT_COLLECTION: 'Rent Collection',
    UTILITY_BILL: 'Utility Bill',
    MAINTENANCE: 'Maintenance',
    SUPPLIES: 'Supplies',
    TRANSPORT: 'Transport',
    MARKETING: 'Marketing',
    INSURANCE: 'Insurance',
    TAXES: 'Taxes',
    OTHER_EXPENSE: 'Other Expense',
    OTHER_INCOME: 'Other Income',
  };

  public paymentMethodLabels: Record<string, string> = {
    CASH: 'Cash',
    BANK_TRANSFER: 'Bank Transfer',
    CHEQUE: 'Cheque',
    UPI: 'UPI',
    CREDIT_CARD: 'Credit Card',
    DEBIT_CARD: 'Debit Card',
    ONLINE: 'Online',
  };

  constructor(
    private dialog: MatDialog,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService,
    private financialTxService: FinancialTransactionService,
    private apiService: ApiService
  ) { }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Expenses', url: '/core/finance/expenses' }
    ]);

    this.subscriptions.add(
      this.searchSubject.pipe(
        debounceTime(300),
        distinctUntilChanged()
      ).subscribe(text => {
        this.searchText = text;
        this.currentPage = 0;
        this.loadExpenses();
      })
    );

    this.loadExpenses();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
    this.subscriptions.unsubscribe();
  }

  // --- Pagination Getters ---
  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get showingFrom(): number {
    return this.totalItems === 0 ? 0 : this.currentPage * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min((this.currentPage + 1) * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  get currentPageDisplay(): number {
    return this.currentPage + 1;
  }

  // --- Data Loading ---
  private loadExpenses(): void {
    this.loading = true;
    this.cdr.markForCheck();

    if (this.selectedCategoryFilter !== 'All' || this.searchText.trim()) {
      const request: any = {
        transactionType: 'EXPENSE',
        page: this.currentPage,
        size: this.pageSize
      };

      if (this.selectedCategoryFilter !== 'All') {
        request.category = this.selectedCategoryFilter;
      }

      if (this.searchText.trim()) {
        request.searchText = this.searchText.trim();
      }

      this.subscriptions.add(
        this.financialTxService.search(request).subscribe({
          next: (res) => {
            this.expenses = res?.data?.records ?? [];
            this.totalItems = res?.data?.totalCount ?? 0;
            this.loading = false;
            this.cdr.markForCheck();
          },
          error: () => {
            this.loading = false;
            this.cdr.markForCheck();
          }
        })
      );
    } else {
      this.subscriptions.add(
        this.financialTxService.searchExpenses(this.currentPage, this.pageSize).subscribe({
          next: (res) => {
            this.expenses = res?.data?.records ?? [];
            this.totalItems = res?.data?.totalCount ?? 0;
            this.loading = false;
            this.cdr.markForCheck();
          },
          error: () => {
            this.loading = false;
            this.cdr.markForCheck();
          }
        })
      );
    }
  }

  // --- UI Actions ---
  onCategoryFilterChange(category: TransactionCategory | 'All'): void {
    this.selectedCategoryFilter = category;
    this.hasActiveFilters = category !== 'All';
    this.currentPage = 0;
    this.loadExpenses();
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onSearch(): void {
    this.currentPage = 0;
    this.loadExpenses();
  }

  onReset(): void {
    this.selectedCategoryFilter = 'All';
    this.hasActiveFilters = false;
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[1];
    this.currentPage = 0;
    this.loadExpenses();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 0;
    this.loadExpenses();
  }

  goToPage(page: number): void {
    const zeroPage = page - 1;
    if (zeroPage < 0 || zeroPage >= this.totalPages) return;
    this.currentPage = zeroPage;
    this.loadExpenses();
  }

  prevPage(): void {
    if (this.currentPage > 0) {
      this.currentPage--;
      this.loadExpenses();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages - 1) {
      this.currentPage++;
      this.loadExpenses();
    }
  }

  trackById(_: number, item: FinancialTransaction): string {
    return item.id;
  }

  getCategoryLabel(category: string): string {
    return this.categoryLabels[category] ?? category;
  }

  getPaymentMethodLabel(method: string): string {
    return this.paymentMethodLabels[method] ?? method;
  }

  // --- CRUD Actions ---
  onAddNewExpenses(): void {
    const dialogRef = this.dialog.open(ExpensesManagementModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      data: {
        expense: null,
        categories: this.categories,
        categoryLabels: this.categoryLabels,
        paymentMethodLabels: this.paymentMethodLabels,
      },
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
    });

    dialogRef.afterClosed().subscribe((result: FinancialTransaction | null) => {
      if (result) {
        this.currentPage = 0;
        this.loadExpenses();
      }
    });
  }

  onEditExpense(expense: FinancialTransaction): void {
    const dialogRef = this.dialog.open(ExpensesManagementModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      data: {
        expense: { ...expense },
        categories: this.categories,
        categoryLabels: this.categoryLabels,
        paymentMethodLabels: this.paymentMethodLabels,
      },
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
    });

    dialogRef.afterClosed().subscribe((result: FinancialTransaction | null) => {
      if (result) {
        this.loadExpenses();
      }
    });
  }

  onDeleteExpense(id: string): void {
    this.confirmService.confirmDelete('this expense').subscribe(confirmed => {
      if (confirmed) {
        this.subscriptions.add(
          this.financialTxService.delete(id).subscribe({
            next: (res) => {
              if (res?.success) {
                this.apiService.openSnackBar('Expense deleted successfully.', 'SUCCESS');
                if (this.expenses.length === 1 && this.currentPage > 0) {
                  this.currentPage--;
                }
                this.loadExpenses();
              } else {
                this.apiService.openSnackBar(res?.message ?? 'Failed to delete expense.', 'ERROR');
              }
            },
            error: () => {
              this.apiService.openSnackBar('Failed to delete expense.', 'ERROR');
            }
          })
        );
      }
    });
  }
}
