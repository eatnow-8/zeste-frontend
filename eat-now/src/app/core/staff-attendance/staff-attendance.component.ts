import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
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
import { trackRow } from '../../common-library/utils/track-by';

interface SheetRow extends StaffAttendanceRow { dirty: boolean; }

/** Daily staff attendance sheet, plus a computed monthly payroll report (nothing is paid from here). */
@Component({
  selector: 'app-staff-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDatepickerModule, MatNativeDateModule,MatButtonToggleModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './staff-attendance.component.html',
  styleUrl: './staff-attendance.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StaffAttendanceComponent implements OnInit {
  private readonly service = inject(StaffAttendanceService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  readonly monthOpts = monthOptions();
  readonly statuses: { value: StaffStatus; label: string }[] = [
    { value: 'PRESENT', label: 'Present' }, { value: 'HALF_DAY', label: 'Half day' },
    { value: 'ABSENT', label: 'Absent' }, { value: 'LEAVE', label: 'Leave' }
  ];
  tab: 'attendance' | 'payroll' = 'attendance';
  today = new Date().toISOString().slice(0, 10);
  date = this.today;
  month = this.today.slice(0, 7);
  rows: SheetRow[] = [];
  payroll: PayrollRow[] = [];
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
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
    const done = () => { this.isLoading = false; this.cdr.markForCheck(); };
    if (this.tab === 'attendance') {
      this.service.sheet(this.date).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.rows = (res.data ?? []).map(r => ({ ...r, dirty: false })); done(); },
        error: () => { this.rows = []; done(); }
      });
    } else {
      this.service.payroll(this.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.payroll = res.data ?? []; done(); },
        error: () => { this.payroll = []; done(); }
      });
    }
  }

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
