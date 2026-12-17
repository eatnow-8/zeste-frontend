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
import { Agreement, AgreementStatus, AgreementsService } from '../../shared/services/agreements.service';
import { TenantService } from '../../shared/services/tenant.service';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { AgreementDialogComponent, AgreementTenant } from './agreement-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';

/** Rent agreements per tenant. Signing is recorded by the owner (no e-sign); the preview can be printed. */
@Component({
  selector: 'app-agreements',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, EnCommonTableComponent],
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
  tableColumns: TableColumn[] = [];

  readonly pageSizeOptions = [5, 10, 25];
  pageSize = 10;
  currentPage = 1;
  get pagedRows(): Agreement[] { return this.rows.slice((this.currentPage - 1) * this.pageSize, this.currentPage * this.pageSize); }
  get totalItems(): number { return this.rows.length; }
  goToPage(n: number): void { this.currentPage = n; this.cdr.markForCheck(); }
  onPageSizeChange(n: number): void { this.pageSize = n; this.currentPage = 1; this.cdr.markForCheck(); }
  readonly statuses: AgreementStatus[] = ['DRAFT', 'SENT', 'SIGNED', 'EXPIRED'];
  rows: Agreement[] = [];
  tenants: AgreementTenant[] = [];
  statusFilter = '';
  preview: Agreement | null = null;
  isLoading = false;

  ngOnInit(): void {
    const label = (v: string) => v.charAt(0) + v.slice(1).toLowerCase();
    this.tableColumns = [
      { key: 'tenantName', header: 'Tenant', type: 'text', cssClass: 'f-14-m' },
      { key: 'period', header: 'Period', type: 'text', valueGetter: (a: Agreement) => `${a.startDate} to ${a.endDate}` },
      { key: 'monthlyRent', header: 'Rent', type: 'currency-inr' },
      { key: 'status', header: 'Status', type: 'status', valueGetter: (a: Agreement) => label(a.status),
        statusClassMap: { Draft: 'status-inactive', Sent: 'status-pending', Signed: 'status-active', Expired: 'status-inactive' } },
      { key: 'view', header: 'View / send', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false },
      { key: 'actions', header: 'Actions', type: 'actions' }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Rent agreements', url: '/core/agreements' }
    ]);
    this.tenantService.getTenants(0, 100).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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
    this.service.list(this.statusFilter).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(): void { this.open(null); }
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

  show(a: Agreement): void { this.preview = a; }
  print(): void { window.print(); }
}
