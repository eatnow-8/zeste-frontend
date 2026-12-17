import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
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
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule],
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

  add(): void { this.form = { visitorName: '', inTime: this.nowLocal() }; }
  edit(row: Visitor): void {
    this.form = { ...row, inTime: row.inTime?.slice(0, 16) ?? null, outTime: row.outTime?.slice(0, 16) ?? null };
  }
  /** Guest arrived: an expected visit becomes IN with the arrival time now. */
  markIn(row: Visitor): void { this.form = { ...row, inTime: this.nowLocal(), outTime: null }; }
  markOut(row: Visitor): void { this.form = { ...row, inTime: row.inTime?.slice(0, 16) ?? null, outTime: this.nowLocal() }; }
  cancel(): void { this.form = null; }

  get canSave(): boolean { return !!this.form && !!this.form.visitorName?.trim() && !this.isSaving; }

  save(): void {
    if (!this.form || !this.canSave) return;
    this.isSaving = true;
    this.service.save(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Visitor saved', undefined, { duration: 3000 });
          this.form = null;
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
