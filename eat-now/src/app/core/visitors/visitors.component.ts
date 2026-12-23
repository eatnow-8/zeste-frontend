import { NgxMaterialTimepickerModule } from 'ngx-material-timepicker';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { take } from 'rxjs';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { SIDE_PANEL_CONFIG, toDate, toIsoDate, TIMEPICKER_THEME, placeTimepickerBeside } from '../../shared/utils/form-panel';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { VisitorPassDialogComponent } from '../../features/tenant/tenant-visitors/visitor-pass-dialog.component';
import { GatePassDialogComponent } from './gate-pass-dialog.component';
import { TenantService } from '../../shared/services/tenant.service';
import { Visitor, VisitorService, VisitorStatus } from '../../shared/services/visitor.service';
import { trackRow } from '../../common-library/utils/track-by';
import { filterRows } from '../../common-library/utils/search';

/** Gate log: record a visitor coming in, mark them out, filter by status and day. */
@Component({
  selector: 'app-visitors',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatRadioModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, MatDatepickerModule, MatNativeDateModule, NgxMaterialTimepickerModule, EnCommonTableComponent],
  templateUrl: './visitors.component.html',
  styleUrl: './visitors.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VisitorsComponent implements OnInit {
  private readonly service = inject(VisitorService);
  private readonly tenantService = inject(TenantService);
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
  @ViewChild('visitorTpl', { static: true }) visitorTpl!: TemplateRef<unknown>;
  @ViewChild('outTpl', { static: true }) outTpl!: TemplateRef<unknown>;
  @ViewChild('rowActionsTpl', { static: true }) rowActionsTpl!: TemplateRef<unknown>;
  readonly pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 1;
  columns: TableColumn[] = [];

  private buildColumns(): TableColumn[] {
    const label: Record<string, string> = { IN: 'Inside', EXPECTED: 'Expected', CANCELLED: 'Cancelled', OUT: 'Left' };
    return [
      { key: 'visitorName', header: 'Visitor', type: 'template', cellTemplate: this.visitorTpl },
      { key: 'phone', header: 'Phone', type: 'text', valueGetter: r => r.phone || null },
      { key: 'purpose', header: 'Purpose', type: 'text', truncate: true, valueGetter: r => r.purpose || null },
      { key: 'tenantName', header: 'Visiting', type: 'text', valueGetter: r => r.tenantName ? r.tenantName + (r.roomNumber ? ` · Room ${r.roomNumber}` : '') + (r.bedNumber ? ` · Bed ${r.bedNumber}` : '') : null },
      { key: 'inTime', header: 'In', type: 'date', dateFormat: 'dd MMM, HH:mm' },
      { key: 'outTime', header: 'Out', type: 'template', cellTemplate: this.outTpl },
      {
        key: 'status', header: 'Status', type: 'status', valueGetter: r => label[r.status] ?? 'Left',
        statusClassMap: { 'Inside': 'status-active', 'Expected': 'status-pending', 'Left': 'status-inactive', 'Cancelled': 'status-inactive' }
      },
      { key: 'gate', header: 'Gate', type: 'template', cellTemplate: this.rowActionsTpl, cssClass: 'text-center', headerClass: 'text-center' },
      { key: 'actions', header: 'Actions', type: 'actions' }
    ];
  }

  search = '';
  get filtered() { return filterRows(this.rows, this.search); }
  get pagedRows(): Visitor[] { return this.filtered.slice((this.currentPage - 1) * this.pageSize, this.currentPage * this.pageSize); }
  goToPage(page: number): void { this.currentPage = page; this.cdr.markForCheck(); }
  onPageSizeChange(size: number): void { this.pageSize = size; this.currentPage = 1; this.cdr.markForCheck(); }
  /** Cancelled visits cannot be edited (same rule as before). */
  onEditRow(row: Visitor): void { if (row.status !== 'CANCELLED') this.edit(row); }
  status: VisitorStatus | '' = '';
  date = '';
  rows: Visitor[] = [];
  /** Residents the visitor can be here to meet. shortcut: first 200 only, upgrade to a search picker for bigger hostels. */
  residents: { id: string; name: string; room?: string }[] = [];
  form: Visitor | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.columns = this.buildColumns();
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Visitors', url: '/core/visitors' }
    ]);
    this.load();
    this.tenantService.getTenants(0, 200).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.residents = (res.data?.records ?? []).filter(t => !!t.id).map(t => ({ id: t.id!, name: t.fullName, room: (t as { roomNumber?: string }).roomNumber }));
        this.cdr.markForCheck();
      },
      error: () => { /* the picker just stays empty; the visit can still be logged without a resident */ }
    });
  }

  load(): void {
    this.isLoading = true;
    this.currentPage = 1;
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

  checkPass(): void {
    this.dialog.open(GatePassDialogComponent, { width: '440px', maxWidth: '95vw' })
      .afterClosed().pipe(take(1)).subscribe(letIn => { if (letIn) this.load(); });
  }

  showPass(row: Visitor): void {
    this.dialog.open(VisitorPassDialogComponent, { width: '360px', maxWidth: '95vw', data: row });
  }

  /** With pass: the visitor comes later and gets a QR pass; without: they are at the gate and are logged in now. */
  setWithPass(on: boolean): void {
    if (!this.form) return;
    this.form.expected = on;
    if (on) this.form.outTime = null;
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
    this.ref = this.dialog.open(this.formDialog, { ...SIDE_PANEL_CONFIG, width: '760px' });
    this.ref.afterClosed().pipe(take(1)).subscribe(() => { this.form = null; this.cdr.markForCheck(); });
  }
  closeForm(): void { this.ref?.close(); this.form = null; this.cdr.markForCheck(); }

  /** Date part of a "yyyy-MM-ddTHH:mm" value (picker) and its time part (time input). */
  readonly timeTheme = TIMEPICKER_THEME;
  readonly placeBeside = placeTimepickerBeside;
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
          if (res.data?.passCode && res.data.status === 'EXPECTED') this.showPass(res.data);
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
