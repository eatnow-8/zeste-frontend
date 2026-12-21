import { tenantBack } from '../tenant-back';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { TIMEPICKER_THEME, toDate, toIsoDate } from '../../../shared/utils/form-panel';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Visitor, VisitorService } from '../../../shared/services/visitor.service';
import { VisitorPassDialogComponent } from './visitor-pass-dialog.component';
import { trackRow } from '../../../common-library/utils/track-by';

/** Resident portal: pre-approve a guest; the gate staff mark them IN when they arrive. */
@Component({
  selector: 'app-tenant-visitors',
  standalone: true,
  imports: [CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatIconModule, MatDatepickerModule, MatNativeDateModule, MatProgressSpinnerModule, NgxMaterialTimepickerModule],
  templateUrl: './tenant-visitors.component.html',
  styleUrls: ['../tenant-self.scss', './tenant-visitors.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantVisitorsComponent implements OnInit {
  private readonly location = inject(Location);
  private readonly service = inject(VisitorService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly toDate = toDate;
  readonly timeTheme = TIMEPICKER_THEME;
  activeView: 'list' | 'create' = 'list';
  /** Earliest day the date picker allows. */
  readonly today = new Date();
  rows: Visitor[] = [];
  form: Visitor = { visitorName: '', phone: '', purpose: '', inTime: '' };
  isLoading = false;
  isSaving = false;

  ngOnInit(): void { this.load(); }

  onBack(): void {
    if (this.activeView === 'create') { this.activeView = 'list'; this.cdr.markForCheck(); return; }
    tenantBack(this.router, this.location);
  }

  openCreate(): void {
    this.form = { visitorName: '', phone: '', purpose: '', inTime: '' };
    this.activeView = 'create';
  }

  /** The fixed footer and the on-screen keyboard cover the lower fields; bring the tapped field to the middle. */
  keepInView(e: Event): void {
    const el = e.target as HTMLElement;
    setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
  }

  count(status: string): number { return this.rows.filter(r => r.status === status).length; }
  statusLabel(r: Visitor): string { return r.status === 'IN' ? 'Inside' : r.status === 'OUT' ? 'Left' : (r.status ?? '').toLowerCase().replace(/^./, c => c.toUpperCase()); }
  statusClass(r: Visitor): string { return r.status === 'EXPECTED' ? 'status-pending' : r.status === 'IN' || r.status === 'OUT' ? 'status-active' : 'status-inactive'; }

  timePart(v: string | null | undefined): string { return v?.slice(11, 16) ?? ''; }
  /** Recombine the picked date and time into "yyyy-MM-ddTHH:mm"; no date clears it. */
  setDateTime(date: Date | null, time: string): void {
    const d = toIsoDate(date);
    this.form.inTime = d ? `${d}T${time || '09:00'}` : '';
    this.cdr.markForCheck();
  }

  /** Same as setDateTime for the expected leaving time (optional). */
  setOutDateTime(date: Date | null, time: string): void {
    const d = toIsoDate(date);
    this.form.outTime = d ? `${d}T${time || '18:00'}` : null;
    this.cdr.markForCheck();
  }

  get outBeforeIn(): boolean { return !!this.form.outTime && !!this.form.inTime && this.form.outTime < this.form.inTime; }
  get canSave(): boolean { return !!this.form.visitorName.trim() && !!this.form.inTime && !this.outBeforeIn && !this.isSaving; }

  load(): void {
    this.isLoading = true;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  save(): void {
    if (!this.canSave) return;
    this.isSaving = true;
    this.service.mySave(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.form = { visitorName: '', phone: '', purpose: '', inTime: '' };
          this.activeView = 'list';
          this.load();
          if (res.data?.passCode) this.showPass(res.data); // the pass is made as soon as the guest is added
          else this.snack.open('Guest added', undefined, { duration: 3000 });
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  showPass(row: Visitor): void {
    this.dialog.open(VisitorPassDialogComponent, { width: '360px', maxWidth: '95vw', data: row });
  }

  cancel(row: Visitor): void {
    this.service.mySave({ id: row.id, status: 'CANCELLED' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { if (res.success) { this.snack.open('Visit cancelled', undefined, { duration: 3000 }); this.load(); } }
    });
  }
}
