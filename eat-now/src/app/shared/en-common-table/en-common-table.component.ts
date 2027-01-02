import { PageSizeSelectComponent } from '../page-size-select/page-size-select.component';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  TemplateRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { LiveSearchDirective } from '../../common-library/directives/live-search.directive';

export class OPSMenu {
  name!: string;
  link!: string;
}

export interface TableColumn {
  key: string;
  header: string;
  type?: 'text' | 'date' | 'currency-inr' | 'number' | 'status' | 'priority' | 'toggle' | 'badge-list' | 'actions' | 'template';
  cssClass?: string;
  headerClass?: string;
  truncate?: boolean;
  dateFormat?: string;
  statusClassMap?: Record<string, string>;
  priorityClassMap?: Record<string, string>;
  badgeClassMap?: Record<string, string>;
  deleteIcon?: string;
  /** Per-row name of the second action button; '' hides it (default: "Delete"). */
  deleteLabel?: (row: any) => string;
  /** Per-row: false hides the Edit button. */
  canEdit?: (row: any) => boolean;
  cellTemplate?: TemplateRef<any>;
  valueGetter?: (row: any) => any;
  showInMobile?: boolean;
  mobileLabel?: string;
  /** Header click asks the parent to sort by this column (see sortChanged). */
  sortable?: boolean;
}

@Component({
  selector: 'app-en-common-table',
  standalone: true,
  imports: [LiveSearchDirective, PageSizeSelectComponent, CommonModule, FormsModule, MatTableModule, MatSlideToggleModule, MatProgressSpinnerModule],
  templateUrl: './en-common-table.component.html',
  styleUrl: './en-common-table.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EnCommonTableComponent {
  @Input() columns: TableColumn[] = [];
  @Input() data: any[] = [];
  @Input() mobileData?: any[];
  @Input() totalItems = 0;
  @Input() pageSize = 10;
  @Input() pageSizeOptions: number[] = [5, 10, 25];
  @Input() currentPage = 1;
  @Input() loading = false;
  /** Text under the spinner while the first page loads. */
  @Input() loadingText = 'Loading...';
  @Input() hasActiveFilters = false;
  @Input() searchText = '';
  /** Shows a search box above the table. The parent filters its own rows on searchChanged. */
  @Input() searchable = false;
  @Output() searchChanged = new EventEmitter<string>();
  @Input() noDataTitle = 'No records found.';
  @Input() noDataSubtitle = '';
  @Input() noDataFilteredTitle = 'No results found.';
  @Input() noDataFilteredSubtitle = 'Try adjusting your filters or search text to find what you are looking for.';
  @Input() ariaLabel = 'Data table';
  @Input() mobileTitleKey = '';
  @Input() mobileStatusKey = '';
  @Input() mobileStatusClassMap: Record<string, string> = {};
  @Input() mobileCardTemplate?: TemplateRef<any>;
  @Input() showMessageAction = false;
  /** Hide the delete action for screens whose backend has no delete endpoint. */
  @Input() showDeleteAction = true;
  @Input() messageIcon = 'bi-envelope';
  /** Column key currently sorted by, and its direction; only used for columns marked sortable. */
  @Input() sortKey = '';
  @Input() sortDesc = false;

  @Output() pageChanged = new EventEmitter<number>();
  @Output() pageSizeChanged = new EventEmitter<number>();
  @Output() editRow = new EventEmitter<any>();
  @Output() deleteRow = new EventEmitter<any>();
  @Output() messageRow = new EventEmitter<any>();
  @Output() reset = new EventEmitter<void>();
  @Output() sortChanged = new EventEmitter<TableColumn>();
  @Output() toggleChanged = new EventEmitter<{ row: any; column: TableColumn }>();

  get displayedColumns(): string[] {
    return this.columns.map(c => c.key);
  }

  get mobileBodyColumns(): TableColumn[] {
    return this.columns.filter(c =>
      c.showInMobile !== false &&
      c.type !== 'actions' &&
      c.type !== 'toggle' &&
      c.key !== this.mobileTitleKey &&
      c.key !== this.mobileStatusKey
    );
  }

  get effectiveMobileData(): any[] {
    return this.mobileData ?? this.data;
  }

  get hasActionsColumn(): boolean {
    return !!this.actionsColumn;
  }

  get actionsColumn(): TableColumn | undefined {
    return this.columns.find(c => c.type === 'actions');
  }

  get isFiltered(): boolean {
    return !!(this.hasActiveFilters || this.searchText);
  }

  get colspanCount(): number {
    return this.displayedColumns.length;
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
    const total = this.totalPages;
    const current = this.currentPage;
    const delta = 2;
    const start = Math.max(1, current - delta);
    const end = Math.min(total, current + delta);
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }

  getColValue(row: any, col: TableColumn): any {
    return col.valueGetter ? col.valueGetter(row) : row[col.key];
  }

  getStatusClass(row: any, col: TableColumn): string {
    const val = this.getColValue(row, col);
    return col.statusClassMap?.[val] ?? '';
  }

  getPriorityClass(row: any, col: TableColumn): string {
    const val = row[col.key];
    return col.priorityClassMap?.[val] ?? '';
  }

  getBadgeClass(item: string, col: TableColumn): string {
    return col.badgeClassMap?.[item] ?? '';
  }

  getToggleChecked(row: any, col: TableColumn): boolean {
    return !!row[col.key];
  }

  getMobileTitle(row: any): string {
    return this.mobileTitleKey ? row[this.mobileTitleKey] : '';
  }

  getMobileStatus(row: any): string {
    if (!this.mobileStatusKey) return '';
    const val = row[this.mobileStatusKey];
    return val ?? '';
  }

  getMobileStatusClass(row: any): string {
    const val = this.getMobileStatus(row);
    return this.mobileStatusClassMap[val] ?? '';
  }

  trackByIndex(index: number): number {
    return index;
  }

  onPageSizeChange(size: number): void {
    this.pageSizeChanged.emit(+size);
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.pageChanged.emit(page);
    }
  }

  prevPage(): void {
    if (this.currentPage > 1) this.pageChanged.emit(this.currentPage - 1);
  }

  nextPage(): void {
    if (this.currentPage < this.totalPages) this.pageChanged.emit(this.currentPage + 1);
  }

  onEdit(row: any): void {
    this.editRow.emit(row);
  }

  onDelete(row: any): void {
    this.deleteRow.emit(row);
  }

  onMessage(row: any): void {
    this.messageRow.emit(row);
  }

  onReset(): void {
    this.reset.emit();
  }

  onToggle(row: any, col: TableColumn): void {
    this.toggleChanged.emit({ row, column: col });
  }
}
