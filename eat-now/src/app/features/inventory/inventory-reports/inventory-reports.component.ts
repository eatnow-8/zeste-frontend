import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { ReportService, ReportTable } from '../../../shared/services/report.service';
import { InventoryManagementService } from '../services/inventory-management.service';

@Component({
  selector: 'app-inventory-reports',
  templateUrl: './inventory-reports.component.html',
  styleUrls: ['./inventory-reports.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryReportsComponent implements OnInit {

  // Only the types inventorycore can build (enums/ReportType).
  readonly reportTypes = [
    { value: 'stock', label: 'Stock Report', icon: 'bi-box-seam', description: 'Stock levels and item status' },
    { value: 'purchase', label: 'Purchase Order Report', icon: 'bi-cart3', description: 'Purchase orders and delivery status' },
    { value: 'supplier', label: 'Supplier Report', icon: 'bi-truck', description: 'Received orders totalled per vendor' },
    { value: 'consumption', label: 'Consumption Report', icon: 'bi-graph-down-arrow', description: 'What was issued or written off' }
  ];

  selectedReportType = 'stock';
  filterForm!: FormGroup;

  /** Real backend lookups for the report-generation filters (id/name only). */
  reportWarehouses: { id: string; name: string }[] = [];
  reportItemTypes: { id: string; name: string }[] = [];
  reportVendors: { id: string; name: string }[] = [];

  poStatusOptions = [
    'CREATED', 'APPROVED', 'SHIPPED', 'RECEIVED', 'PARTIALLY_ACCEPTED',
    'PARTIAL_ACCEPTANCE_REQUESTED', 'REJECTED', 'CANCELLED'
  ];

  isPreviewing = false;
  previewTable: ReportTable | null = null;
  isDownloadingReport = false;

  constructor(
    private fb: FormBuilder,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef,
    private reportService: ReportService,
    private inventoryService: InventoryManagementService
  ) { }

  private previewSub?: Subscription;

  ngOnInit(): void {
    this.initFilterForm();
    // A preview must never stay on screen under other filters.
    this.filterForm.valueChanges.subscribe(() => this.clearPreview());
    this.loadReportFilterLookups();
  }

  initFilterForm(): void {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    this.filterForm = this.fb.group({
      dateFrom: [firstDayOfMonth],
      dateTo: [today],
      categoryId: [null],
      supplierId: [null],
      warehouseId: [null],
      poStatus: [null]
    });
  }

  /**
   * Real warehouse/item-type/vendor lookups used only as optional filters on the real
   * report export. These are non-critical — if any fails, the dropdown just stays empty
   * ("All ...") rather than surfacing a raw HTTP error toast to the user.
   */
  private loadReportFilterLookups(): void {
    this.inventoryService.getAllWarehouses(0, 100, 'createdAt', 'DESC', true).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.reportWarehouses = (res.responseObject || []).map((w: any) => ({ id: w.id, name: w.warehouseName }));
          this.cdr.markForCheck();
        }
      },
      error: () => { /* optional filter — leave dropdown empty */ }
    });

    this.inventoryService.getAllItemTypes(0, 100, 'DESC', true).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.reportItemTypes = (res.responseObject || []).map((t: any) => ({ id: t.id, name: t.itemTypeName }));
          this.cdr.markForCheck();
        }
      },
      error: () => { /* optional filter — leave dropdown empty */ }
    });

    this.inventoryService.getAllVendors(0, 100, 'createdAt', 'DESC', true).subscribe({
      next: (res: any) => {
        if (res?.success) {
          this.reportVendors = (res.responseObject || []).map((v: any) => ({ id: v.id, name: v.vendorName || v.name }));
          this.cdr.markForCheck();
        }
      },
      error: () => { /* optional filter — leave dropdown empty */ }
    });
  }

  onReportTypeChange(type: string): void {
    this.selectedReportType = type;
    this.clearPreview();
  }

  private clearPreview(): void {
    this.previewSub?.unsubscribe();
    this.isPreviewing = false;
    this.previewTable = null;
    this.cdr.markForCheck();
  }

  selectedFormat: 'XLSX' | 'PDF' = 'XLSX';

  exportReport(): void {
    this.downloadRealReport(this.selectedFormat);
  }

  /** The server request for the selected type. */
  private buildRequest(): Record<string, unknown> {
    const { dateFrom, dateTo, warehouseId, categoryId, supplierId, poStatus } = this.filterForm.value;
    const dates = { fromDate: this.toIsoDate(dateFrom), toDate: this.toIsoDate(dateTo) };
    const pick = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => !!v));
    switch (this.selectedReportType) {
      case 'purchase':
        return pick({ reportType: 'PURCHASE_ORDER', ...dates, vendorId: supplierId, status: poStatus });
      case 'supplier':
        return pick({ reportType: 'VENDOR_SPEND', ...dates, vendorId: supplierId });
      case 'consumption':
        return pick({ reportType: 'CONSUMPTION', ...dates, warehouseId, itemTypeId: categoryId });
      default:
        return pick({ reportType: 'INVENTORY', warehouseId, itemTypeId: categoryId });
    }
  }

  /** Shows the real server data as a table before anything is downloaded. */
  previewReport(): void {
    const requestObject = this.buildRequest();
    this.clearPreview();
    this.isPreviewing = true;
    this.cdr.markForCheck();
    this.previewSub = this.reportService.previewInventoryTable({ ...requestObject, size: 200 }).subscribe({
      next: res => {
        this.isPreviewing = false;
        this.previewTable = res?.success ? res.responseObject : null;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isPreviewing = false;
        this.previewTable = null;
        this.cdr.markForCheck();
      }
    });
  }

  cellText(cell: string | number | null): string {
    return typeof cell === 'number' ? cell.toLocaleString('en-IN') : (cell ?? '-').toString();
  }

  private downloadRealReport(format: 'XLSX' | 'PDF'): void {
    if (this.isDownloadingReport) return;

    const requestObject = { ...this.buildRequest(), format };

    this.isDownloadingReport = true;
    this.cdr.markForCheck();
    this.reportService.generateInventoryReport(requestObject).subscribe({
      next: ({ blob, filename }) => {
        this.reportService.triggerDownload(blob, filename);
        this.isDownloadingReport = false;
        this.showNotification('Report downloaded.');
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isDownloadingReport = false;
        this.showNotification(err?.message || 'Failed to generate report.');
        this.cdr.markForCheck();
      }
    });
  }

  private toIsoDate(date: Date | string | null): string {
    if (!date) return '';
    const d = new Date(date);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  showNotification(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }
}
