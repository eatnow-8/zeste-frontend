import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { toDate, toIsoDate } from '../../shared/utils/form-panel';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { Meal, MessAttendanceService, MessRow, MessStatus } from '../../shared/services/mess-attendance.service';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { trackRow } from '../../common-library/utils/track-by';
import { filterRows } from '../../common-library/utils/search';

interface SheetRow extends MessRow { dirty: boolean; }

/** Staff marks which residents ate, skipped or opted out of a meal. */
@Component({
  selector: 'app-mess-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDatepickerModule, MatNativeDateModule,MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule, EnCommonTableComponent],
  templateUrl: './mess-attendance.component.html',
  styleUrl: './mess-attendance.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MessAttendanceComponent implements OnInit {
  private readonly service = inject(MessAttendanceService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<unknown>;
  columns: TableColumn[] = [];
  page = 1;
  pageSize = 10;
  readonly pageSizeOptions = [10, 25, 50];
  readonly tiles = [
    { key: 'ATE', label: 'Ate', icon: 'check_circle', tone: 'success' },
    { key: 'SKIPPED', label: 'Skipped', icon: 'cancel', tone: 'error' },
    { key: 'OPTED_OUT', label: 'Opted out', icon: 'block', tone: 'neutral' },
    { key: 'UNMARKED', label: 'Not marked', icon: 'pending', tone: 'warning' }
  ];
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  readonly meals: { value: Meal; label: string }[] = [
    { value: 'BREAKFAST', label: 'Breakfast' }, { value: 'LUNCH', label: 'Lunch' }, { value: 'DINNER', label: 'Dinner' }
  ];
  readonly statuses: { value: MessStatus; label: string }[] = [
    { value: 'ATE', label: 'Ate' }, { value: 'SKIPPED', label: 'Skipped' }, { value: 'OPTED_OUT', label: 'Opted out' }
  ];
  // local date: toISOString() is UTC and shows yesterday before 05:30 in India
  private readonly dayLabel: Record<string, string> = { ATE: 'Ate', SKIPPED: 'Skipped', OPTED_OUT: 'Opted out' };
  date = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  meal: Meal = 'LUNCH';
  rows: SheetRow[] = [];
  counts: Record<string, number> = {};
  optOutsByMeal: Record<string, number> = {};
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.columns = [
      { key: 'name', header: 'Tenant', type: 'text', cssClass: 'f-14-m' },
      { key: 'roomNumber', header: 'Room', type: 'text', valueGetter: (r: SheetRow) => r.roomNumber || '–' },
      // The whole day at a glance: a resident's opt-out for another meal shows here without switching meals.
      ...this.meals.map(m => ({
        key: 'day' + m.value, header: m.label, type: 'text' as const,
        valueGetter: (r: SheetRow) => this.dayLabel[r.meals?.[m.value] ?? ''] ?? 'Eating'
      })),
      { key: 'status', header: 'Mark attendance', type: 'template', cellTemplate: this.statusTpl }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Mess attendance', url: '/core/mess-attendance' }
    ]);
    this.load();
  }

  load(): void {
    if (!this.date) return;
    this.page = 1;
    this.isLoading = true;
    this.service.sheet(this.date, this.meal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = (res.data?.rows ?? []).map(r => ({ ...r, dirty: false }));
        this.counts = res.data?.counts ?? {};
        this.optOutsByMeal = res.data?.optOutsByMeal ?? {};
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.rows = []; this.counts = {}; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  get mealLabel(): string { return this.meals.find(m => m.value === this.meal)?.label ?? ''; }
  search = '';
  /** Search narrows what is shown only: counts and Save still cover every row. */
  get visibleRows(): SheetRow[] { return filterRows(this.rows, this.search); }
  get pagedRows(): SheetRow[] { const i = (this.page - 1) * this.pageSize; return this.visibleRows.slice(i, i + this.pageSize); }
  goToPage(n: number): void { this.page = n; this.cdr.markForCheck(); }
  onPageSizeChange(size: number): void { this.pageSize = size; this.page = 1; this.cdr.markForCheck(); }

  get dirtyRows(): SheetRow[] { return this.rows.filter(r => r.dirty && r.status); }
  get canSave(): boolean { return this.dirtyRows.length > 0 && !this.isSaving; }

  save(): void {
    const marks = this.dirtyRows.map(r => ({ tenantId: r.tenantId, status: r.status as MessStatus }));
    this.isSaving = true;
    this.service.save(this.date, this.meal, marks).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Mess attendance saved', undefined, { duration: 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
