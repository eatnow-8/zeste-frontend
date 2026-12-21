import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { trackRow } from '../../common-library/utils/track-by';
import { PayLine, StaffAttendanceService } from '../../shared/services/staff-attendance.service';
import { ApiService } from '../../common-library/services/api.service';

export interface PayrollConfigData { staffId: string; name: string; }

/** Set how one staff member is paid: earnings (optionally in proportion to attendance) and deductions. */
@Component({
  selector: 'app-payroll-config-dialog',
  standalone: true,
  imports: [InrPipe, CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatCheckboxModule, MatChipsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './payroll-config-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PayrollConfigDialogComponent implements OnInit {
  private readonly service = inject(StaffAttendanceService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  lines: PayLine[] = [];
  loading = true;
  saving = false;

  constructor(private ref: MatDialogRef<PayrollConfigDialogComponent, boolean>, @Inject(MAT_DIALOG_DATA) public data: PayrollConfigData) { }

  ngOnInit(): void {
    this.service.configGet(this.data.staffId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.lines = (res.data?.components ?? []).map(l => ({ ...l })); this.loading = false; this.cdr.markForCheck(); },
      error: () => { this.loading = false; this.cdr.markForCheck(); }
    });
  }

  add(type: 'EARNING' | 'DEDUCTION', name = ''): void { this.lines.push({ name, type, amount: 0, prorate: true }); }
  remove(i: number): void { this.lines.splice(i, 1); }

  get earnings(): number { return this.sum('EARNING'); }
  get deductions(): number { return this.sum('DEDUCTION'); }
  private sum(t: string): number { return this.lines.filter(l => l.type === t).reduce((a, l) => a + (Number(l.amount) || 0), 0); }
  get valid(): boolean {
    return this.lines.every(l => !!l.name.trim() && Number(l.amount) >= 0)
      && (!this.lines.length || this.lines.some(l => l.type === 'EARNING')) && !this.saving;
  }

  save(): void {
    if (!this.valid) return;
    this.saving = true;
    const components = this.lines.map(l => ({ ...l, name: l.name.trim(), amount: Number(l.amount) || 0, prorate: l.type === 'EARNING' ? l.prorate : false }));
    this.service.configSave(this.data.staffId, components).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) { this.api.openSnackBar(res.message || 'Pay structure saved', 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.saving = false; this.cdr.markForCheck(); }
    });
  }

  cancel(): void { this.ref.close(false); }
}
