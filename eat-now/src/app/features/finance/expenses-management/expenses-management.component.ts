import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Subject, Subscription } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ExpensesManagementModalComponent, EXPENSE_CATEGORIES, EXPENSE_CATEGORY_LABELS } from '../expenses-management-modal/expenses-management-modal.component';
import { FinancialTransactionService } from '../../../shared/services/financial-transaction.service';
import { FinancialTransaction, TransactionCategory, TransactionSearchRequest } from '../financial-transaction.model';
import { ApiService } from '../../../common-library/services/api.service';

import { trackRow } from '../../../common-library/utils/track-by';
@Component({
  selector: 'app-expenses-management',
  templateUrl: './expenses-management.component.html',
  styleUrl: './expenses-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExpensesManagementComponent implements OnInit, OnDestroy {
  /** Reuse row DOM across reloads (see common-library/utils/track-by). */
  readonly trackRow = trackRow;

  public selectedCategoryFilter: TransactionCategory | 'All' = 'All';
  public searchText: string = '';

  private searchSubject = new Subject<string>();
  private subscriptions = new Subscription();

  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 10;
  public currentPage = 0;
  public totalItems = 0;
  public loading = false;
  public loadFailed = false;
  public hasActiveFilters = false;

  public expenses: FinancialTransaction[] = [];

  public displayedColumns: string[] = ['title', 'category', 'amount', 'date', 'paymentMethod', 'partyName', 'actions'];

  // Expense categories of zestecore ZesteEnums.FinancialCategory.
  public categories: TransactionCategory[] = [...EXPENSE_CATEGORIES];

  public categoryLabels: Record<string, string> = {
    ...EXPENSE_CATEGORY_LABELS,
    RENT_COLLECTION: 'Rent Collection',
    SECURITY_DEPOSIT: 'Security Deposit',
    PENALTY: 'Penalty',
    REFUND_REVERSAL: 'Refund Reversal',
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
    this.loadFailed = false;
    this.cdr.markForCheck();

    // /financial-transactions/all ignores searchText and also returns income, so always use
    // /search with literal field filters (zestecore SafeSearch): expense type, category, narration.
    const request: TransactionSearchRequest = {
      transactionType: 'EXPENSE',
      page: this.currentPage,
      size: this.pageSize
    };
    if (this.selectedCategoryFilter !== 'All') {
      request.category = this.selectedCategoryFilter;
    }
    if (this.searchText.trim()) {
      request.narration = this.searchText.trim();
    }

    this.subscriptions.add(
      this.financialTxService.search(request, 'ALL').subscribe({
        next: (res) => {
          // success:false "No data found" means an empty page; any other failure is an error.
          this.loadFailed = !res?.success && !/no data/i.test(res?.message ?? '');
          this.expenses = res?.success ? (res?.data?.records ?? []) : [];
          this.totalItems = res?.success ? (res?.data?.totalCount ?? 0) : 0;
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.loadFailed = true;
          this.expenses = [];
          this.totalItems = 0;
          this.cdr.markForCheck();
        }
      })
    );
  }

  retry(): void {
    this.loadExpenses();
  }

  /** System postings (payments, refunds, orders) and cancelled entries are read-only. */
  canEdit(e: FinancialTransaction): boolean {
    return (!e.referenceType || e.referenceType === 'MANUAL_ENTRY') && e.status !== 'CANCELLED';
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
      disableClose: true, // the dialog asks before discarding typed text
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
      disableClose: true,
    });

    dialogRef.afterClosed().subscribe((result: FinancialTransaction | null) => {
      if (result) {
        this.loadExpenses();
      }
    });
  }

  // No delete action: a wrong expense is cancelled (reversed) from the edit dialog.
}
