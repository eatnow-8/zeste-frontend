import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { monthOptions, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { PayrollRow, StaffAttendanceRow, StaffAttendanceService, StaffStatus } from '../../shared/services/staff-attendance.service';
import { MatDialog } from '@angular/material/dialog';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { PayrollDetailDialogComponent } from './payroll-detail-dialog.component';
import { PayrollConfigDialogComponent } from './payroll-config-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { trackRow } from '../../common-library/utils/track-by';

interface SheetRow extends StaffAttendanceRow { dirty: boolean; }

/** Daily staff attendance sheet, plus a computed monthly payroll report (nothing is paid from here). */
@Component({
  selector: 'app-staff-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDatepickerModule, MatNativeDateModule,MatButtonToggleModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, EnCommonTableComponent],
  templateUrl: './staff-attendance.component.html',
  styleUrl: './staff-attendance.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StaffAttendanceComponent implements OnInit {
  private readonly service = inject(StaffAttendanceService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  readonly monthOpts = monthOptions();
  readonly statuses: { value: StaffStatus; label: string }[] = [
    { value: 'PRESENT', label: 'Present' }, { value: 'HALF_DAY', label: 'Half day' },
    { value: 'ABSENT', label: 'Absent' }, { value: 'LEAVE', label: 'Leave' }
  ];
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<unknown>;
  @ViewChild('payNameTpl', { static: true }) payNameTpl!: TemplateRef<unknown>;
  @ViewChild('payActionsTpl', { static: true }) payActionsTpl!: TemplateRef<unknown>;
  columns: TableColumn[] = [];
  payrollColumns: TableColumn[] = [];
  page = 1;
  pageSize = 10;
  readonly pageSizeOptions = [10, 25, 50];
  readonly tiles = [
    { key: 'PRESENT', label: 'Present', icon: 'check_circle', tone: 'success' },
    { key: 'HALF_DAY', label: 'Half day', icon: 'timelapse', tone: 'warning' },
    { key: 'ABSENT', label: 'Absent', icon: 'cancel', tone: 'error' },
    { key: 'UNMARKED', label: 'Not marked', icon: 'pending', tone: 'neutral' }
  ];
  tab: 'attendance' | 'payroll' = 'attendance';
  // local date: toISOString() is UTC and shows yesterday before 05:30 in India
  today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  search = '';
  private searchTimer?: ReturnType<typeof setTimeout>;
  date = this.today;
  month = this.today.slice(0, 7);
  rows: SheetRow[] = [];
  payroll: PayrollRow[] = [];
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.columns = [
      { key: 'name', header: 'Name', type: 'text', cssClass: 'f-14-m' },
      { key: 'role', header: 'Role', type: 'text', valueGetter: (r: SheetRow) => r.role || '–' },
      { key: 'status', header: 'Status', type: 'template', cellTemplate: this.statusTpl }
    ];
    const n = (key: string, header: string): TableColumn => ({ key, header, type: 'text', cssClass: 'text-end', headerClass: 'text-end', valueGetter: (r: PayrollRow) => (r as unknown as Record<string, unknown>)[key] ?? '–' });
    this.payrollColumns = [
      { key: 'name', header: 'Name', type: 'template', cellTemplate: this.payNameTpl },
      n('present', 'Present'), n('halfDays', 'Half days'), n('absent', 'Absent'), n('leave', 'Leave'),
      n('salary', 'Salary (₹)'), n('payable', 'Payable (₹)'),
      { key: 'actions', header: '', type: 'template', cellTemplate: this.payActionsTpl, cssClass: 'text-end', showInMobile: false }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Staff attendance', url: '/core/staff-attendance' }
    ]);
    this.load();
  }

  setTab(tab: 'attendance' | 'payroll'): void {
    this.tab = tab;
    this.load();
  }

  load(): void {
    if (this.tab === 'attendance' ? !this.date : !this.month) return;
    this.isLoading = true;
    this.page = 1;
    const done = () => { this.isLoading = false; this.cdr.markForCheck(); };
    if (this.tab === 'attendance') {
      this.service.sheet(this.date, this.search.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.rows = (res.data ?? []).map(r => ({ ...r, dirty: false })); done(); },
        error: () => { this.rows = []; done(); }
      });
    } else {
      this.service.payroll(this.month, this.search.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.payroll = res.data ?? []; done(); },
        error: () => { this.payroll = []; done(); }
      });
    }
  }

  /** Search by name or role on both tabs; waits for a pause in typing before asking the server. */
  onSearch(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.load(), 300);
  }

  clearSearch(): void { this.search = ''; this.load(); }

  openDetail(p: PayrollRow): void {
    this.dialog.open(PayrollDetailDialogComponent, { ...SIDE_PANEL_CONFIG, data: { staffId: p.staffId, name: p.name, month: this.month } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(changed => { if (changed) this.load(); });
  }

  configure(p: PayrollRow, e: Event): void {
    e.stopPropagation();
    this.dialog.open(PayrollConfigDialogComponent, { ...SIDE_PANEL_CONFIG, data: { staffId: p.staffId, name: p.name } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => { if (saved) this.load(); });
  }

  count(key: string): number { return this.rows.filter(r => (r.status || 'UNMARKED') === key).length; }
  get pagedRows(): SheetRow[] { const i = (this.page - 1) * this.pageSize; return this.rows.slice(i, i + this.pageSize); }
  get pagedPayroll(): PayrollRow[] { const i = (this.page - 1) * this.pageSize; return this.payroll.slice(i, i + this.pageSize); }
  goToPage(n: number): void { this.page = n; this.cdr.markForCheck(); }
  onPageSizeChange(size: number): void { this.pageSize = size; this.page = 1; this.cdr.markForCheck(); }

  get dirtyRows(): SheetRow[] { return this.rows.filter(r => r.dirty && r.status); }
  get canSave(): boolean { return this.dirtyRows.length > 0 && !this.isSaving; }

  save(): void {
    const marks = this.dirtyRows.map(r => ({ staffId: r.staffId, date: this.date, status: r.status as StaffStatus }));
    this.isSaving = true;
    this.service.save(marks).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Attendance saved', undefined, { duration: 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
