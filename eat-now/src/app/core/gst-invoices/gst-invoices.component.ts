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
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { SIDE_PANEL_CONFIG, monthOptions } from '../../shared/utils/form-panel';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { GstInvoice, GstInvoicesService } from '../../shared/services/gst-invoices.service';
import { TenantService } from '../../shared/services/tenant.service';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';

/** GST invoices on monthly rent: pick a month, generate one per tenant, print it. The tenant's bill is not changed. */
@Component({
  selector: 'app-gst-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule, MatDialogModule, EnCommonTableComponent],
  templateUrl: './gst-invoices.component.html',
  styleUrl: './gst-invoices.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None // the print rules must reach outside this component; classes are gst- prefixed
})
export class GstInvoicesComponent implements OnInit {
  private readonly service = inject(GstInvoicesService);
  private readonly tenantService = inject(TenantService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('formDialog') formDialog!: TemplateRef<unknown>;
  private readonly dialog = inject(MatDialog);
  private ref?: MatDialogRef<unknown>;
  readonly monthOptions = monthOptions();
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<unknown>;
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
  tenants: { id: string; name: string }[] = [];
  tenantId = '';
  rate: number | null = 12;
  showForm = false;
  invoice: GstInvoice | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.tableColumns = [
      { key: 'invoiceNumber', header: 'Invoice', type: 'text', cssClass: 'f-14-m' },
      { key: 'tenantName', header: 'Tenant', type: 'text' },
      { key: 'baseAmount', header: 'Rent', type: 'currency-inr' },
      { key: 'gstAmount', header: 'GST', type: 'text', valueGetter: (r: GstInvoice) => `${r.gstAmount} (${r.gstRatePercent}%)` },
      { key: 'totalAmount', header: 'Total', type: 'currency-inr' },
      { key: 'view', header: 'Actions', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center', showInMobile: false }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'GST invoices', url: '/core/gst-invoices' }
    ]);
    this.tenantService.getTenants(0, 100).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.tenants = (res.data?.records ?? []).filter(t => !!t.id).map(t => ({ id: t.id!, name: t.fullName }));
        this.cdr.markForCheck();
      },
      error: () => { /* the form just has no tenants to pick */ }
    });
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.currentPage = 1;
    this.service.list(this.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  openForm(): void {
    this.showForm = true;
    this.ref = this.dialog.open(this.formDialog, SIDE_PANEL_CONFIG);
    this.ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.showForm = false; this.cdr.markForCheck(); });
    this.cdr.markForCheck();
  }

  closeForm(): void { this.ref?.close(); this.showForm = false; this.cdr.markForCheck(); }

  get canGenerate(): boolean {
    return !!this.tenantId && !!this.month && this.rate !== null && this.rate >= 0 && this.rate <= 28 && !this.isSaving;
  }

  generate(): void {
    if (!this.canGenerate) return;
    this.isSaving = true;
    this.service.generate(this.tenantId, this.month, Number(this.rate)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Invoice generated', undefined, { duration: 3000 });
          this.closeForm();
          this.invoice = res.data;
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  print(): void { window.print(); }
}
