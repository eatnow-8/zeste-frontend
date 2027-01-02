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
import { TIMEPICKER_THEME, toIsoDate } from '../../../shared/utils/form-panel';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Visitor, VisitorService, VISITOR_PHONE } from '../../../shared/services/visitor.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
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
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly timeTheme = TIMEPICKER_THEME;
  activeView: 'list' | 'create' = 'list';
  /** Earliest day the date picker allows. */
  readonly today = new Date();
  rows: Visitor[] = [];
  form: Visitor = { visitorName: '', phone: '', purpose: '' };
  visitDate: Date | null = null;
  visitTime = '';
  loadError = false;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void { this.load(); }

  onBack(): void {
    if (this.activeView === 'create') { this.activeView = 'list'; this.cdr.markForCheck(); return; }
    tenantBack(this.router, this.location);
  }

  openCreate(): void {
    this.form = { visitorName: '', phone: '', purpose: '' };
    this.visitDate = null;
    this.visitTime = '';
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

  /** "yyyy-MM-ddTHH:mm", or '' until both date and time are chosen. */
  get inTime(): string {
    const d = toIsoDate(this.visitDate);
    return d && this.visitTime ? `${d}T${this.visitTime}` : '';
  }
  get inPast(): boolean { return !!this.inTime && new Date(this.inTime).getTime() < Date.now() - 60_000; }
  get phoneInvalid(): boolean { const p = this.form.phone?.trim(); return !!p && !VISITOR_PHONE.test(p); }
  get canSave(): boolean { return !!this.form.visitorName.trim() && !!this.inTime && !this.inPast && !this.phoneInvalid && !this.isSaving; }

  load(): void {
    this.isLoading = true;
    this.loadError = false;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.loadError = res.success === false; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.loadError = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  save(): void {
    if (!this.canSave) return;
    this.isSaving = true;
    this.service.mySave({ ...this.form, inTime: this.inTime }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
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
    this.confirm.confirm('Cancel this visit?', `The pass for ${row.visitorName} will stop working. This cannot be undone.`,
      { confirmText: 'Cancel visit', cancelText: 'Keep it', type: 'danger' })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => {
        if (!ok) return;
        this.service.mySave({ id: row.id, status: 'CANCELLED' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
          next: res => { if (res.success) { this.snack.open('Visit cancelled', undefined, { duration: 3000 }); this.load(); } }
        });
      });
  }
}
