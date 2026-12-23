import { InrPipe } from '../../shared/pipes/inr.pipe';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { Agreement, AgreementStatus, AgreementSummary, AgreementsService } from '../../shared/services/agreements.service';
import { TenantService } from '../../shared/services/tenant.service';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { AgreementDialogComponent, AgreementTenant } from './agreement-dialog.component';
import { BulkAgreementsDialogComponent } from './bulk-agreements-dialog.component';
import { SendAgreementsDialogComponent } from './send-agreements-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { filterRows } from '../../common-library/utils/search';

/** Rent agreements per tenant. Signing is recorded by the owner (no e-sign); the preview can be printed. */
@Component({
  selector: 'app-agreements',
  standalone: true,
  imports: [InrPipe, CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, EnCommonTableComponent],
  templateUrl: './agreements.component.html',
  styleUrl: './agreements.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None // the print rules must reach outside this component; classes are agr- prefixed
})
export class AgreementsComponent implements OnInit {
  private readonly service = inject(AgreementsService);
  private readonly tenantService = inject(TenantService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<unknown>;
  @ViewChild('previewDialog', { static: true }) previewDialog!: TemplateRef<unknown>;
  tableColumns: TableColumn[] = [];

  readonly pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 1;
  search = '';
  get filtered() { return filterRows(this.rows, this.search); }
  get pagedRows(): Agreement[] { return this.filtered.slice((this.currentPage - 1) * this.pageSize, this.currentPage * this.pageSize); }
  get totalItems(): number { return this.filtered.length; }
  goToPage(n: number): void { this.currentPage = n; this.cdr.markForCheck(); }
  onPageSizeChange(n: number): void { this.pageSize = n; this.currentPage = 1; this.cdr.markForCheck(); }
  readonly statuses: AgreementStatus[] = ['DRAFT', 'SENT', 'SIGNED', 'EXPIRED'];
  /** Every agreement; rows is the part matching the status filter. */
  all: Agreement[] = [];
  rows: Agreement[] = [];
  summary: AgreementSummary | null = null;
  tenants: AgreementTenant[] = [];
  statusFilter = '';
  preview: Agreement | null = null;
  /** The preview's drawn signature (PNG data URL), when the tenant signed on screen. */
  signature: string | null = null;
  isLoading = false;

  ngOnInit(): void {
    const label = (v: string) => v.charAt(0) + v.slice(1).toLowerCase();
    this.tableColumns = [
      { key: 'tenantName', header: 'Tenant', type: 'text', cssClass: 'f-14-m' },
      { key: 'period', header: 'Period', type: 'text', valueGetter: (a: Agreement) => `${a.startDate} to ${a.endDate}` },
      { key: 'monthlyRent', header: 'Rent', type: 'currency-inr' },
      { key: 'status', header: 'Status', type: 'status', valueGetter: (a: Agreement) => label(a.status),
        statusClassMap: { Draft: 'status-inactive', Sent: 'status-pending', Signed: 'status-active', Expired: 'status-inactive' } },
      { key: 'sent', header: 'Sent', type: 'text', valueGetter: (a: Agreement) => a.status === 'DRAFT' || !a.sendCount ? '–' : `${a.sendCount}× · ${(a.lastSentAt ?? '').slice(0, 10)}` },
      { key: 'view', header: 'View / send', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false },
      { key: 'actions', header: 'Actions', type: 'actions' }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Rent agreements', url: '/core/agreements' }
    ]);
    this.tenantService.getTenants(0, 200).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.tenants = (res.data?.records ?? []).filter(t => !!t.id).map(t => ({ id: t.id!, name: t.fullName, rentAmount: t.rentAmount, securityDeposit: t.securityDeposit }));
        this.cdr.markForCheck();
      },
      error: () => { /* the form just has no tenants to pick */ }
    });
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.currentPage = 1;
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.all = res.data ?? []; this.applyFilter(); this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.all = []; this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
    this.service.summary().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.summary = res.data ?? null; this.cdr.markForCheck(); },
      error: () => { this.summary = null; this.cdr.markForCheck(); }
    });
  }

  applyFilter(): void {
    this.currentPage = 1;
    this.rows = this.statusFilter ? this.all.filter(a => a.status === this.statusFilter) : this.all;
    this.cdr.markForCheck();
  }

  filterBy(status: AgreementStatus): void { this.statusFilter = status; this.applyFilter(); }

  add(): void { this.open(null); }

  get drafts(): Agreement[] { return this.all.filter(r => r.status === 'DRAFT' && !!r.id); }
  /** Sent but not accepted yet. */
  get pending(): Agreement[] { return this.all.filter(r => r.status === 'SENT' && !!r.id); }

  /** One template, one agreement per tenant. */
  addMany(): void {
    this.preview = null;
    this.dialog.open(BulkAgreementsDialogComponent, { ...SIDE_PANEL_CONFIG, width: '760px', data: this.tenants })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => { if (saved) this.load(); });
  }

  /** Remind every tenant who has not accepted (all by default); signed agreements are not offered. */
  resendMany(): void {
    this.preview = null;
    this.dialog.open(SendAgreementsDialogComponent, { width: '480px', maxWidth: '95vw', data: { rows: this.pending, resend: true } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(done => { if (done) this.load(); });
  }

  resend(a: Agreement): void {
    this.service.resend([a.id!]).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res.success) { this.snack.open('Reminder sent to the tenant', undefined, { duration: 3000 }); this.load(); }
    });
  }

  /** Send many drafts at once (all by default). */
  sendMany(): void {
    this.preview = null;
    this.dialog.open(SendAgreementsDialogComponent, { width: '480px', maxWidth: '95vw', data: { rows: this.drafts, resend: false } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sent => { if (sent) this.load(); });
  }
  edit(a: Agreement): void { this.open(a); }

  private open(agreement: Agreement | null): void {
    this.preview = null;
    this.dialog.open(AgreementDialogComponent, { ...SIDE_PANEL_CONFIG, data: { agreement, tenants: this.tenants } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => { if (saved) this.load(); });
  }

  /** Makes a draft visible to the resident so they can accept it. */
  send(a: Agreement): void {
    this.service.save({ ...a, status: 'SENT' }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res.success) { this.snack.open('Agreement sent to the resident', undefined, { duration: 3000 }); this.load(); }
    });
  }

  /** Opens the agreement in a centred popup. */
  show(a: Agreement): void {
    this.preview = a;
    this.signature = null;
    if (a.id && a.hasSignature) {
      this.service.signature(a.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
        this.signature = res.data?.signatureImage ?? null;
        this.cdr.markForCheck();
      });
    }
    this.dialog.open(this.previewDialog, { width: '760px', maxWidth: '95vw', maxHeight: '92vh', autoFocus: false })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.preview = null; this.cdr.markForCheck(); });
  }
  closePreview(): void { this.dialog.closeAll(); }
  print(): void { window.print(); }
}
