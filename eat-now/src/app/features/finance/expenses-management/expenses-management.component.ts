import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { Subject } from 'rxjs';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { ExpensesManagementModalComponent } from '../expenses-management-modal/expenses-management-modal.component';
import { SelectionModel } from '@angular/cdk/collections';
import { ConfirmService } from '../../../shared/services/confirm.service';

export interface ExpenseItem {
  id: string;
  title: string;
  category: string;
  amount: number;
  date: Date;
  paymentMethod: string;
  vendor: string;
  description?: string;
  notes?: string;
  attachment?: string; // URL or base64
}

@Component({
  selector: 'app-expenses-management',
  templateUrl: './expenses-management.component.html',
  styleUrl: './expenses-management.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ExpensesManagementComponent implements OnInit, OnDestroy {
  // Toolbar filters
  public selectedCategoryFilter: string = 'All';
  public searchText: string = '';

  private searchSubject = new Subject<string>();

  // Pagination
  public pageSizeOptions: number[] = [5, 10, 25];
  public pageSize = 5;
  public currentPage = 1;
  public loading = false;
  public hasActiveFilters = false;

  // Data
  private allExpenses: ExpenseItem[] = [];
  public filteredExpenses: ExpenseItem[] = [];
  public pagedExpenses: ExpenseItem[] = [];

  // Table Columns
  public displayedColumns: string[] = ['title', 'category', 'amount', 'date', 'paymentMethod', 'vendor', 'actions'];
  public selection = new SelectionModel<ExpenseItem>(true, []);

  // Categories & Payment Methods (for filtering & modal)
  public categories: string[] = ['Utilities', 'Maintenance', 'Supplies', 'Rent', 'Salaries', 'Others'];
  public paymentMethods: string[] = ['Cash', 'Bank Transfer', 'Credit Card', 'UPI', 'Cheque'];

  constructor(
    private dialog: MatDialog,
    private confirmService: ConfirmService,
    private cdr: ChangeDetectorRef,
    private breadcrumbService: BreadcrumbService
  ) { }

  ngOnInit(): void {
    this.breadcrumbService.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Finance', url: '/core/finance' },
      { label: 'Expenses', url: '/core/finance/expenses' }
    ]);
    this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(text => {
      this.searchText = text;
      this.currentPage = 1;
      this.applyAllFilters();
      this.cdr.markForCheck();
    });

    this.allExpenses = [
      {
        id: 'EXP001',
        title: 'Electricity Bill',
        category: 'Utilities',
        amount: 1250.00,
        date: new Date(2025, 9, 15),
        paymentMethod: 'Bank Transfer',
        vendor: 'State Electricity Board',
        description: 'Monthly electricity bill for October',
        notes: 'Paid on time'
      },
      {
        id: 'EXP002',
        title: 'Office Rent',
        category: 'Rent',
        amount: 15000.00,
        date: new Date(2025, 9, 1),
        paymentMethod: 'Cheque',
        vendor: 'ABC Realty',
        description: 'Monthly office rent'
      },
      {
        id: 'EXP003',
        title: 'Printer Paper & Ink',
        category: 'Supplies',
        amount: 850.50,
        date: new Date(2025, 9, 20),
        paymentMethod: 'Credit Card',
        vendor: 'Office Depot',
        notes: 'Bulk purchase'
      },
      {
        id: 'EXP004',
        title: 'Building Maintenance',
        category: 'Maintenance',
        amount: 3200.00,
        date: new Date(2025, 9, 18),
        paymentMethod: 'Cash',
        vendor: 'Local Contractor'
      },
      {
        id: 'EXP005',
        title: 'Internet Bill',
        category: 'Utilities',
        amount: 999.00,
        date: new Date(2025, 9, 10),
        paymentMethod: 'UPI',
        vendor: 'Jio Fiber'
      },
      {
        id: 'EXP006',
        title: 'Staff Salaries',
        category: 'Salaries',
        amount: 45000.00,
        date: new Date(2025, 9, 30),
        paymentMethod: 'Bank Transfer',
        vendor: 'HR Department'
      }
    ];

    this.applyAllFilters();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  // --- Pagination Getters ---
  get totalItems(): number {
    return this.filteredExpenses.length;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / this.pageSize));
  }

  get showingFrom(): number {
    return this.totalItems === 0 ? 0 : (this.currentPage - 1) * this.pageSize + 1;
  }

  get showingTo(): number {
    return Math.min(this.currentPage * this.pageSize, this.totalItems);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  // --- UI Actions ---
  onFilter(): void {
    const order = ['All', ...this.categories];
    const idx = order.indexOf(this.selectedCategoryFilter);
    this.selectedCategoryFilter = order[(idx + 1) % order.length];
    this.hasActiveFilters = this.selectedCategoryFilter !== 'All';
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onSearchChange(text: string): void {
    this.searchSubject.next(text);
  }

  onSearch(): void {
    this.currentPage = 1;
    this.applyAllFilters();
    this.cdr.markForCheck();
  }

  onReset(): void {
    this.selectedCategoryFilter = 'All';
    this.hasActiveFilters = false;
    this.searchText = '';
    this.pageSize = this.pageSizeOptions[0];
    this.currentPage = 1;
    this.applyAllFilters();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = +size;
    this.currentPage = 1;
    this.updatePagedExpenses();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.updatePagedExpenses();
  }

  prevPage(): void {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.updatePagedExpenses();
    }
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.updatePagedExpenses();
    }
  }

  trackById(_: number, item: ExpenseItem): string {
    return item.id;
  }

  /** Whether the number of selected elements matches the total number of rows. */
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.pagedExpenses.length;
    return numSelected === numRows;
  }

  /** Selects all rows if they are not all selected; otherwise clear selection. */
  masterToggle() {
    this.isAllSelected() ?
      this.selection.clear() :
      this.pagedExpenses.forEach(row => this.selection.select(row));
  }

  /** The label for the checkbox on the passed row */
  checkboxLabel(row?: ExpenseItem): string {
    if (!row) {
      return `${this.isAllSelected() ? 'select' : 'deselect'} all`;
    }
    return `${this.selection.isSelected(row) ? 'deselect' : 'select'} row ${row.title}`;
  }

  // --- Core Logic ---
  private applyAllFilters(): void {
    let list = this.applyCategoryFilter(this.allExpenses, this.selectedCategoryFilter);
    if (this.searchText.trim()) {
      const q = this.searchText.trim().toLowerCase();
      list = list.filter(e =>
        (e.title || '').toLowerCase().includes(q) ||
        (e.category || '').toLowerCase().includes(q) ||
        (e.vendor || '').toLowerCase().includes(q)
      );
    }
    this.filteredExpenses = list;
    this.updatePagedExpenses();
    this.cdr.markForCheck();
  }

  private applyCategoryFilter(list: ExpenseItem[], filter: string): ExpenseItem[] {
    if (filter === 'All') return [...list];
    return list.filter(e => e.category === filter);
  }

  private updatePagedExpenses(): void {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.pagedExpenses = this.filteredExpenses.slice(start, end);
  }

  // --- CRUD Actions ---
  onAddNewExpenses(): void {
    const dialogRef = this.dialog.open(ExpensesManagementModalComponent, {
      width: '720px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      data: { expense: null, categories: this.categories, paymentMethods: this.paymentMethods },
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
      disableClose: false,
      autoFocus: false,
    });

    dialogRef.afterClosed().subscribe((result: ExpenseItem) => {
      if (result) {
        result.id = 'EXP' + String(this.allExpenses.length + 1).padStart(3, '0');
        this.allExpenses.push(result);
        this.applyAllFilters();
      }
    });
  }

  onEditExpense(expense: ExpenseItem): void {
    const dialogRef = this.dialog.open(ExpensesManagementModalComponent, {
      width: '560px',
      maxWidth: '90vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      data: { expense: { ...expense }, categories: this.categories, paymentMethods: this.paymentMethods },
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-dark-backdrop',
    });

    dialogRef.afterClosed().subscribe((result: ExpenseItem) => {
      if (result) {
        const index = this.allExpenses.findIndex(e => e.id === expense.id);
        if (index !== -1) {
          this.allExpenses[index] = result;
          this.applyAllFilters();
        }
      }
    });
  }

  onDeleteExpense(id: string): void {
    this.confirmService.confirmDelete('this expense').subscribe(confirmed => {
      if (confirmed) {
        this.allExpenses = this.allExpenses.filter(e => e.id !== id);
        this.applyAllFilters();
      }
    });
  }
}