import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { SIDE_PANEL_CONFIG, monthOptions } from '../../shared/utils/form-panel';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { GstCandidate, GstInvoice, GstInvoicesService, GstSettings } from '../../shared/services/gst-invoices.service';
import { trackRow } from '../../common-library/utils/track-by';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';

/** GST invoices on monthly rent: the month's paid rent bills are listed, tick the tenants and generate their invoices in one go. The tenant's bill is not changed. */
@Component({
  selector: 'app-gst-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, EnCommonTableComponent],
  templateUrl: './gst-invoices.component.html',
  styleUrl: './gst-invoices.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None // the print rules must reach outside this component; classes are gst- prefixed
})
export class GstInvoicesComponent implements OnInit {
  private readonly service = inject(GstInvoicesService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = inject(MatDialog);

  readonly trackRow = trackRow;
  @ViewChild('formDialog') formDialog!: TemplateRef<unknown>;
  @ViewChild('cancelDialog') cancelDialog!: TemplateRef<unknown>;
  @ViewChild('settingsDialog') settingsDialog!: TemplateRef<unknown>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<unknown>;
  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<unknown>;
  private ref?: MatDialogRef<unknown>;
  readonly monthOptions = monthOptions();
  tableColumns: TableColumn[] = [];

  readonly pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 1;
  get pagedRows(): GstInvoice[] { return this.rows.slice((this.currentPage - 1) * this.pageSize, this.currentPage * this.pageSize); }
  get totalItems(): number { return this.rows.length; }
  goToPage(n: number): void { this.currentPage = n; this.cdr.markForCheck(); }
  onPageSizeChange(n: number): void { this.pageSize = n; this.currentPage = 1; this.cdr.markForCheck(); }

  month = new Date().toISOString().slice(0, 7);
  rows: GstInvoice[] = [];
  invoice: GstInvoice | null = null;
  isLoading = false;
  isSaving = false;

  /** Supplier details; invoices cannot be issued until the GSTIN is saved. */
  gst: GstSettings = {};
  settingsLoaded = false;
  form: { legalName: string; gstin: string; address: string; sacCode: string; rate: number | null } = { legalName: '', gstin: '', address: '', sacCode: '996311', rate: 12 };

  /** The generate panel: the month's rent bills and who is ticked. */
  candidates: GstCandidate[] = [];
  picked = new Set<string>();
  rate: number | null = 12;
  loadingCandidates = false;
  search = '';

  get settingsReady(): boolean { return !!this.gst.gstin && !!this.gst.legalName; }

  ngOnInit(): void {
    this.tableColumns = [
      { key: 'invoiceNumber', header: 'Invoice', type: 'text', cssClass: 'f-14-m' },
      { key: 'tenantName', header: 'Tenant', type: 'text' },
      { key: 'baseAmount', header: 'Rent', type: 'currency-inr' },
      { key: 'gstAmount', header: 'GST', type: 'text', valueGetter: (r: GstInvoice) => `${r.gstAmount} (${r.gstRatePercent}%)` },
      { key: 'totalAmount', header: 'Total', type: 'currency-inr' },
      { key: 'status', header: 'Status', type: 'template', cellTemplate: this.statusTpl },
      { key: 'view', header: 'Actions', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'GST invoices', url: '/core/gst-invoices' }
    ]);
    this.loadSettings();
    this.load();
  }

  loadSettings(): void {
    this.service.settings().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.gst = res.data ?? {};
        this.settingsLoaded = true;
        if (this.gst.defaultRatePercent != null) this.rate = this.gst.defaultRatePercent;
        this.cdr.markForCheck();
      },
      error: () => { this.settingsLoaded = true; this.cdr.markForCheck(); }
    });
  }

  load(): void {
    this.isLoading = true;
    this.currentPage = 1;
    this.service.list(this.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /* ---------- settings ---------- */

  openSettings(): void {
    this.form = { legalName: this.gst.legalName ?? '', gstin: this.gst.gstin ?? '', address: this.gst.address ?? '', sacCode: this.gst.sacCode ?? '996311', rate: this.gst.defaultRatePercent ?? 12 };
    this.open(this.settingsDialog);
  }

  get gstinOk(): boolean { return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(this.form.gstin.trim().toUpperCase()); }
  get canSaveSettings(): boolean {
    return !!this.form.legalName.trim() && this.gstinOk && !!this.form.address.trim() && /^[0-9]{4,8}$/.test(this.form.sacCode.trim())
      && (this.form.rate === null || (this.form.rate >= 0 && this.form.rate <= 28)) && !this.isSaving;
  }

  saveSettings(): void {
    if (!this.canSaveSettings) return;
    this.isSaving = true;
    this.service.saveSettings({ legalName: this.form.legalName.trim(), gstin: this.form.gstin.trim().toUpperCase(), address: this.form.address.trim(),
      sacCode: this.form.sacCode.trim(), defaultRatePercent: this.form.rate }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) { this.snack.open('GST settings saved', undefined, { duration: 3000 }); this.closeForm(); this.loadSettings(); }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  /* ---------- generate ---------- */

  openForm(): void {
    if (!this.settingsReady) {
      this.snack.open('Add your GST details first, then generate invoices.', undefined, { duration: 4000 });
      this.openSettings();
      return;
    }
    this.search = '';
    this.loadCandidates();
    this.open(this.formDialog);
  }

  loadCandidates(): void {
    this.loadingCandidates = true;
    this.picked = new Set<string>();
    this.service.candidates(this.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.candidates = res.data ?? [];
        // paid rent that has no invoice yet is what the owner usually wants: tick it up front
        this.candidates.filter(c => c.paid && !c.invoiceNumber).forEach(c => this.picked.add(c.tenantId));
        this.loadingCandidates = false;
        this.cdr.markForCheck();
      },
      error: () => { this.candidates = []; this.loadingCandidates = false; this.cdr.markForCheck(); }
    });
  }

  get shown(): GstCandidate[] {
    const q = this.search.trim().toLowerCase();
    return q ? this.candidates.filter(c => c.tenantName.toLowerCase().includes(q) || (c.roomNumber ?? '').toLowerCase().includes(q)) : this.candidates;
  }
  get open_(): GstCandidate[] { return this.shown.filter(c => !c.invoiceNumber); }
  get allPicked(): boolean { return this.open_.length > 0 && this.open_.every(c => this.picked.has(c.tenantId)); }
  get pickedUnpaid(): number { return this.candidates.filter(c => this.picked.has(c.tenantId) && !c.paid).length; }
  get pickedTotal(): number { return this.candidates.filter(c => this.picked.has(c.tenantId)).reduce((s, c) => s + c.baseAmount, 0); }
  get pickedGst(): number { return Math.round(this.pickedTotal * (this.rate ?? 0)) / 100; }

  toggle(id: string): void { this.picked.has(id) ? this.picked.delete(id) : this.picked.add(id); }
  toggleAll(): void {
    const all = this.allPicked;
    this.open_.forEach(c => all ? this.picked.delete(c.tenantId) : this.picked.add(c.tenantId));
  }

  get canGenerate(): boolean {
    return this.picked.size > 0 && this.rate !== null && this.rate >= 0 && this.rate <= 28 && !this.isSaving;
  }

  generate(): void {
    if (!this.canGenerate) return;
    this.isSaving = true;
    this.service.generateMany(this.month, [...this.picked], Number(this.rate)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          const r = res.data;
          this.snack.open(r.created + ' invoice(s) generated' + (r.skipped ? ', ' + r.skipped + ' skipped: ' + r.reasons.slice(0, 2).join('; ') : ''), undefined, { duration: 6000 });
          this.closeForm();
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  /* ---------- cancel ---------- */

  cancelTarget: GstInvoice | null = null;
  cancelReason = '';

  askCancel(inv: GstInvoice): void {
    this.cancelTarget = inv;
    this.cancelReason = '';
    this.open(this.cancelDialog);
  }

  confirmCancel(): void {
    const inv = this.cancelTarget;
    if (!inv || this.cancelReason.trim().length < 3 || this.isSaving) return;
    this.isSaving = true;
    this.service.cancel(inv.id, this.cancelReason.trim()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) { this.snack.open('Invoice cancelled', undefined, { duration: 3000 }); if (this.invoice?.id === inv.id) this.invoice = res.data; this.closeForm(); this.load(); }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  /* ---------- dialogs and print ---------- */

  private open(tpl: TemplateRef<unknown>): void {
    this.ref = this.dialog.open(tpl, SIDE_PANEL_CONFIG);
    this.cdr.markForCheck();
  }

  closeForm(): void { this.ref?.close(); this.cdr.markForCheck(); }

  isCancelled(r: GstInvoice): boolean { return r.status === 'CANCELLED'; }

  print(): void { window.print(); }
}
