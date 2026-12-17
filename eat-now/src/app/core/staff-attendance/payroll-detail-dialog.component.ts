import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { PayrollDetail, StaffAttendanceService } from '../../shared/services/staff-attendance.service';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { PayrollConfigDialogComponent } from './payroll-config-dialog.component';
import { trackRow } from '../../common-library/utils/track-by';

export interface PayrollDetailData { staffId: string; name: string; month: string; }

/** One staff member's month: attendance for every day, each pay line and the net amount. */
@Component({
  selector: 'app-payroll-detail-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule],
  templateUrl: './payroll-detail-dialog.component.html',
  styles: [`
    .pd-days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
    .pd-day { text-align: center; font-size: 12px; padding: 6px 0; border-radius: 6px; border: 1px solid var(--card-border); color: var(--text-muted); }
    .pd-day b { display: block; font-size: 13px; color: var(--text-color); }
    .pd-PRESENT { background: #e6f6ee; border-color: #b6e3cb; }
    .pd-HALF_DAY { background: #fff6e0; border-color: #f2dca0; }
    .pd-ABSENT { background: #fdeaea; border-color: #f2b9b9; }
    .pd-LEAVE { background: #e8eefc; border-color: #bccaf2; }
    .pd-net { font-size: 22px; font-weight: 700; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PayrollDetailDialogComponent implements OnInit {
  private readonly service = inject(StaffAttendanceService);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  detail: PayrollDetail | null = null;
  loading = true;
  changed = false;

  constructor(private ref: MatDialogRef<PayrollDetailDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: PayrollDetailData) { }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.service.payrollDetail(this.data.staffId, this.data.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.detail = res.data ?? null; this.loading = false; this.cdr.markForCheck(); },
      error: () => { this.loading = false; this.cdr.markForCheck(); }
    });
  }

  /** Monday-first blanks so day 1 sits under the right weekday. */
  get lead(): number[] {
    if (!this.detail) return [];
    const wd = (new Date(this.detail.days[0].date + 'T00:00:00').getDay() + 6) % 7;
    return Array.from({ length: wd }, (_, i) => i);
  }
  dayNo(date: string): number { return Number(date.slice(8)); }
  label(s: string | null): string { return s ? s.replace('_', ' ').toLowerCase() : 'not marked'; }

  editStructure(): void {
    this.dialog.open(PayrollConfigDialogComponent, { ...SIDE_PANEL_CONFIG, data: { staffId: this.data.staffId, name: this.data.name } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => { if (saved) { this.changed = true; this.load(); } });
  }

  close(): void { this.ref.close(this.changed); }
}
