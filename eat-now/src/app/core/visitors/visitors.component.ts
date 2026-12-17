import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { take } from 'rxjs';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { SIDE_PANEL_CONFIG, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { Visitor, VisitorService, VisitorStatus } from '../../shared/services/visitor.service';
import { trackRow } from '../../common-library/utils/track-by';

/** Gate log: record a visitor coming in, mark them out, filter by status and day. */
@Component({
  selector: 'app-visitors',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, MatDatepickerModule, MatNativeDateModule],
  templateUrl: './visitors.component.html',
  styleUrl: './visitors.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VisitorsComponent implements OnInit {
  private readonly service = inject(VisitorService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('formDialog') formDialog!: TemplateRef<unknown>;
  private readonly dialog = inject(MatDialog);
  private ref?: MatDialogRef<unknown>;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  readonly trackRow = trackRow;
  status: VisitorStatus | '' = '';
  date = '';
  rows: Visitor[] = [];
  form: Visitor | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Visitors', url: '/core/visitors' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.list(this.status, this.date).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /** Local "yyyy-MM-ddTHH:mm" for datetime-local inputs. */
  private nowLocal(): string {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  }

  add(): void { this.form = { visitorName: '', inTime: this.nowLocal() }; this.openForm(); }
  edit(row: Visitor): void {
    this.form = { ...row, inTime: row.inTime?.slice(0, 16) ?? null, outTime: row.outTime?.slice(0, 16) ?? null };
    this.openForm();
  }
  /** Guest arrived: an expected visit becomes IN with the arrival time now. */
  markIn(row: Visitor): void { this.form = { ...row, inTime: this.nowLocal(), outTime: null }; this.openForm(); }
  markOut(row: Visitor): void {
    this.form = { ...row, inTime: row.inTime?.slice(0, 16) ?? null, outTime: this.nowLocal() };
    this.openForm();
  }
  cancel(): void { this.closeForm(); }

  private openForm(): void {
    this.ref = this.dialog.open(this.formDialog, SIDE_PANEL_CONFIG);
    this.ref.afterClosed().pipe(take(1)).subscribe(() => { this.form = null; this.cdr.markForCheck(); });
  }
  closeForm(): void { this.ref?.close(); this.form = null; this.cdr.markForCheck(); }

  /** Date part of a "yyyy-MM-ddTHH:mm" value (picker) and its time part (time input). */
  timePart(v: string | null | undefined): string { return v?.slice(11, 16) ?? ''; }
  /** Recombine picker date + time into "yyyy-MM-ddTHH:mm"; empty date clears the value. */
  setDateTime(field: 'inTime' | 'outTime', date: Date | null, time: string): void {
    if (!this.form) return;
    const d = toIsoDate(date);
    this.form[field] = d ? `${d}T${time || '00:00'}` : null;
  }

  get canSave(): boolean { return !!this.form && !!this.form.visitorName?.trim() && !this.isSaving; }

  save(): void {
    if (!this.form || !this.canSave) return;
    this.isSaving = true;
    this.service.save(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Visitor saved', undefined, { duration: 3000 });
          this.closeForm();
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
