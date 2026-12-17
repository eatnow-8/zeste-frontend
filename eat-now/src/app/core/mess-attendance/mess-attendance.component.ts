import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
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
import { trackRow } from '../../common-library/utils/track-by';

interface SheetRow extends MessRow { dirty: boolean; }

/** Staff marks which residents ate, skipped or opted out of a meal. */
@Component({
  selector: 'app-mess-attendance',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDatepickerModule, MatNativeDateModule,MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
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
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  readonly meals: { value: Meal; label: string }[] = [
    { value: 'BREAKFAST', label: 'Breakfast' }, { value: 'LUNCH', label: 'Lunch' }, { value: 'DINNER', label: 'Dinner' }
  ];
  readonly statuses: { value: MessStatus; label: string }[] = [
    { value: 'ATE', label: 'Ate' }, { value: 'SKIPPED', label: 'Skipped' }, { value: 'OPTED_OUT', label: 'Opted out' }
  ];
  date = new Date().toISOString().slice(0, 10);
  meal: Meal = 'LUNCH';
  rows: SheetRow[] = [];
  counts: Record<string, number> = {};
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Mess attendance', url: '/core/mess-attendance' }
    ]);
    this.load();
  }

  load(): void {
    if (!this.date) return;
    this.isLoading = true;
    this.service.sheet(this.date, this.meal).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = (res.data?.rows ?? []).map(r => ({ ...r, dirty: false }));
        this.counts = res.data?.counts ?? {};
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.rows = []; this.counts = {}; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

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
