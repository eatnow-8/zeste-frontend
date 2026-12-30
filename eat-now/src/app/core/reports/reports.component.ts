import { ConfirmService } from '../../shared/services/confirm.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { ScheduleDialogComponent } from './schedule-dialog/schedule-dialog.component';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';

import { ReportCell, ReportService, ReportTable, ReportTemplate, SavedReport } from '../../shared/services/report.service';
import { LoginService } from '../../auth/login.service';
import { trackRow } from '../../common-library/utils/track-by';

type ReportFormat = 'XLSX' | 'PDF';
type ZesteReportType = 'EXPENSE' | 'REVENUE' | 'PAYMENT' | 'RESIDENT' | 'OCCUPANCY' | 'SERVICE_REQUEST'
  | 'PLAN_REVENUE' | 'SUBSCRIPTION' | 'HOSTEL';

interface ReportTypeOption {
  value: ZesteReportType;
  label: string;
  description: string;
  icon: string;
  /** Which date filter this report type needs. */
  dateMode: 'range-required' | 'range-optional' | 'as-of-optional' | 'none';
  restricted: boolean;
  /** Shown under optional dates: what leaving them empty gives. */
  hint?: string;
}

/** The platform admin's (CEO) organisation reports; the server allows these to that login only. */
const PLATFORM_REPORT_TYPES: ReportTypeOption[] = [
  { value: 'PLAN_REVENUE', label: 'Plan Revenue Report', description: 'Plan and add-on payments received from hostel owners.',
    icon: 'bi-graph-up-arrow', dateMode: 'range-required', restricted: false },
  { value: 'SUBSCRIPTION', label: 'Subscription Report', description: "Every owner's current plan, status and end date.",
    icon: 'bi-card-checklist', dateMode: 'none', restricted: false },
  { value: 'HOSTEL', label: 'Hostel Report', description: 'Hostels and branches on the platform, or those onboarded in a range.',
    icon: 'bi-buildings', dateMode: 'range-optional', restricted: false, hint: 'Leave both empty to include every hostel and branch.' }
];

const FINANCIAL_ROLES = ['SUPER_ADMIN', 'ADMIN'];

@Component({
  selector: 'app-reports',
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatFormFieldModule,
    MatInputModule,
    MatTooltipModule,
    MatMenuModule,
    MatCheckboxModule,
    MatExpansionModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    EnCommonTableComponent,
    BaseChartDirective
  ],
  providers: [provideCharts(withDefaultRegisterables())]
})
export class ReportsComponent implements OnInit {
  private readonly confirmService = inject(ConfirmService);

  reportTypes: ReportTypeOption[] = [
    {
      value: 'EXPENSE',
      label: 'Expense Report',
      description: 'All recorded expenses for a date range, grouped by category.',
      icon: 'bi-wallet2',
      dateMode: 'range-required',
      restricted: true
    },
    {
      value: 'REVENUE',
      label: 'Revenue Report',
      description: 'All recorded revenue for a date range.',
      icon: 'bi-graph-up-arrow',
      dateMode: 'range-required',
      restricted: true
    },
    {
      value: 'PAYMENT',
      label: 'Payment Report',
      description: 'Resident payments with status breakdown for a date range.',
      icon: 'bi-credit-card',
      dateMode: 'range-required',
      restricted: true
    },
    {
      value: 'RESIDENT',
      label: 'Resident Report',
      description: 'Active residents, or residents who checked in during a date range.',
      icon: 'bi-people',
      dateMode: 'range-optional',
      restricted: false,
      hint: 'Leave both empty to include all currently active tenants.'
    },
    {
      value: 'OCCUPANCY',
      label: 'Occupancy Report',
      description: 'A point-in-time snapshot of beds, occupancy and pending check-ins.',
      icon: 'bi-building',
      dateMode: 'as-of-optional',
      restricted: false
    },
    {
      value: 'SERVICE_REQUEST',
      label: 'Service Request Report',
      description: 'Complaints and service requests raised in a date range.',
      icon: 'bi-tools',
      dateMode: 'range-required',
      restricted: false
    }
  ];

  selectedType: ReportTypeOption = this.reportTypes[3];
  format: ReportFormat = 'XLSX';

  fromDate: Date | null = null;
  toDate: Date | null = null;
  asOfDate: Date | null = null;

  isGenerating = false;
  canAccessFinancialReports = false;

  // ---- table / chart preview ----
  templates: ReportTemplate[] = [];
  savedReports: SavedReport[] = [];
  table: ReportTable | null = null;
  isLoadingTable = false;
  view: 'table' | 'chart' = 'table';

  /** All columns the report can show (from the first load), and the ones picked, in order. */
  availableColumns: string[] = [];
  selectedColumns: string[] = [];
  sortBy = '';
  sortDesc = false;
  page = 0;
  pageSize = 50;
  readonly pageSizeOptions = [10, 25, 50];

  chartType: 'bar' | 'line' | 'doughnut' = 'bar';
  chartGroupBy = '';
  chartMetric: 'COUNT' | 'SUM' = 'COUNT';
  chartValueColumn = '';
  chartData: ChartData | null = null;
  readonly chartOptions: ChartConfiguration['options'] = { responsive: true, maintainAspectRatio: false };

  // ---- save panel ----
  showSavePanel = false;
  showSaved = false;
  savedId: string | undefined;
  saveName = '';
  saveFolder = '';
  saveTags = '';
  saveNotes = '';
  saveShared = false;

  readonly trackRow = trackRow;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private reportService: ReportService,
    private loginService: LoginService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.canAccessFinancialReports = this.loginService.hasAnyRole(FINANCIAL_ROLES);
    if (this.loginService.hasAnyRole(['CEO'])) {
      this.reportTypes = PLATFORM_REPORT_TYPES;
      this.selectedType = PLATFORM_REPORT_TYPES[0];
    }
    if (this.isLocked(this.selectedType)) {
      const firstUnlocked = this.reportTypes.find(type => !this.isLocked(type));
      if (firstUnlocked) {
        this.selectedType = firstUnlocked;
      }
    }
    this.reportService.getTemplates().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      // An older server sends hostel templates to every login: keep the ones this login's reports can open.
      this.templates = (res?.data ?? []).filter(t => this.reportTypes.some(type => type.value === t.reportType));
      this.cdr.markForCheck();
    });
    this.loadSaved();
    this.applyDefaultDates();
    this.loadTable(true);
  }

  isLocked(type: ReportTypeOption): boolean {
    return type.restricted && !this.canAccessFinancialReports;
  }

  selectType(type: ReportTypeOption): void {
    if (this.isLocked(type)) {
      this.showNotification('Only Admins can generate financial reports.');
      return;
    }
    this.selectedType = type;
    this.resetView();
    this.applyDefaultDates();
    this.loadTable(true);
  }

  /** Back to the plain report: all columns, default order, no saved report open. */
  private resetView(): void {
    this.fromDate = null;
    this.toDate = null;
    this.asOfDate = null;
    this.table = null;
    this.chartData = null;
    this.availableColumns = [];
    this.selectedColumns = [];
    this.sortBy = '';
    this.sortDesc = false;
    this.page = 0;
    this.chartGroupBy = '';
    this.chartMetric = 'COUNT';
    this.chartValueColumn = '';
    this.savedId = undefined;
    this.view = 'table';
  }

  /** Reports that need a range open on the last 30 days so a table shows straight away. */
  private applyDefaultDates(): void {
    if (this.selectedType.dateMode === 'range-required') {
      const to = new Date();
      const from = new Date();
      from.setDate(from.getDate() - 30);
      this.fromDate = from;
      this.toDate = to;
    }
  }

  get isDateRangeIncomplete(): boolean {
    return !!this.fromDate !== !!this.toDate;
  }

  get isDateRangeInvalid(): boolean {
    return !!(this.fromDate && this.toDate && this.fromDate > this.toDate);
  }

  get canGenerate(): boolean {
    if (this.isGenerating || this.isLocked(this.selectedType)) return false;
    if (this.selectedType.dateMode === 'range-required') {
      return !!this.fromDate && !!this.toDate && !this.isDateRangeInvalid;
    }
    if (this.selectedType.dateMode === 'range-optional') {
      return !this.isDateRangeIncomplete && !this.isDateRangeInvalid;
    }
    return true;
  }

  /** The request shared by the table, the chart and the download, so all three show the same data. */
  private buildRequest(): Record<string, any> {
    const requestObject: Record<string, any> = { reportType: this.selectedType.value };

    if (this.selectedType.dateMode === 'range-required' || (this.selectedType.dateMode === 'range-optional' && this.fromDate && this.toDate)) {
      requestObject['fromDate'] = this.toIsoDate(this.fromDate);
      requestObject['toDate'] = this.toIsoDate(this.toDate);
    } else if (this.selectedType.dateMode === 'as-of-optional' && this.asOfDate) {
      requestObject['asOfDate'] = this.toIsoDate(this.asOfDate);
    }
    if (this.selectedColumns.length) {
      requestObject['columns'] = this.selectedColumns;
    }
    if (this.sortBy) {
      requestObject['sortBy'] = this.sortBy;
      requestObject['sortDesc'] = this.sortDesc;
    }
    return requestObject;
  }

  /** Reloads the table. `resetColumns` is true when the report itself changed. */
  loadTable(resetColumns = false): void {
    if (!this.canGenerate) {
      this.cdr.markForCheck();
      return;
    }
    this.isLoadingTable = true;
    this.cdr.markForCheck();
    this.reportService.previewTable({ ...this.buildRequest(), page: this.page, size: this.pageSize })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.isLoadingTable = false;
          if (res?.success) {
            this.table = res.data;
            if (resetColumns || !this.availableColumns.length) {
              this.availableColumns = [...res.data.columns];
              this.selectedColumns = [...res.data.columns];
            }
            if (this.view === 'chart') this.loadChart();
          } else {
            this.table = null;
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoadingTable = false;
          this.table = null;
          this.cdr.markForCheck();
        }
      });
  }

  // ---- column / sort controls ----

  toggleColumn(column: string): void {
    const picked = this.selectedColumns.includes(column);
    if (picked && this.selectedColumns.length === 1) return;
    // Keep the original report order for newly ticked columns.
    this.selectedColumns = picked
      ? this.selectedColumns.filter(c => c !== column)
      : [...this.selectedColumns, column];
    if (this.sortBy && !this.availableColumns.includes(this.sortBy)) this.sortBy = '';
    this.page = 0;
    this.loadTable();
  }

  moveColumn(column: string, step: -1 | 1): void {
    const i = this.selectedColumns.indexOf(column);
    const j = i + step;
    if (i < 0 || j < 0 || j >= this.selectedColumns.length) return;
    const next = [...this.selectedColumns];
    [next[i], next[j]] = [next[j], next[i]];
    this.selectedColumns = next;
    this.loadTable();
  }

  setSort(column: string): void {
    this.sortDesc = this.sortBy === column ? !this.sortDesc : false;
    this.sortBy = column;
    this.page = 0;
    this.loadTable();
  }

  goToPage(page: number): void {
    this.page = Math.max(0, page - 1);
    this.loadTable();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.page = 0;
    this.loadTable();
  }

  // The shared table wants column keys and row objects; the report API sends names and arrays.
  private gridFor?: ReportTable;
  private gridColumns: TableColumn[] = [];
  private gridRows: Record<string, string>[] = [];

  private buildGrid(): void {
    if (!this.table || this.table === this.gridFor) return;
    this.gridFor = this.table;
    // Keys come from the column name, not its position: when columns are reordered the table sees new keys and redraws its header.
    const keys = this.table.columns.map(name => this.columnKey(name));
    this.gridColumns = this.table.columns.map((name, i) => ({ key: keys[i], header: name, type: 'text' as const, sortable: true }));
    this.gridRows = this.table.records.map(r => Object.fromEntries(r.map((cell, i) => [keys[i], this.cellText(cell)])));
  }

  get tableColumns(): TableColumn[] { this.buildGrid(); return this.gridColumns; }
  get tableRows(): Record<string, string>[] { this.buildGrid(); return this.gridRows; }
  get firstColumnKey(): string { return this.tableColumns[0]?.key ?? ''; }
  get sortKey(): string { return this.sortBy ? this.columnKey(this.sortBy) : ''; }

  private columnKey(name: string): string { return 'col_' + name.replace(/\W+/g, '_'); }

  onSortColumn(col: TableColumn): void {
    this.setSort(col.header);
  }

  cellText(cell: ReportCell): string {
    return typeof cell === 'number' ? cell.toLocaleString('en-IN') : (cell ?? '-').toString();
  }

  // ---- chart ----

  showView(view: 'table' | 'chart'): void {
    this.view = view;
    if (view === 'chart') {
      if (!this.chartGroupBy && this.availableColumns.length) this.chartGroupBy = this.availableColumns[0];
      this.loadChart();
    }
    this.cdr.markForCheck();
  }

  setChartType(type: 'bar' | 'line' | 'doughnut'): void {
    this.chartType = type;
    this.cdr.markForCheck();
  }

  get chartJsType(): ChartType {
    return this.chartType;
  }

  loadChart(): void {
    if (!this.chartGroupBy) return;
    if (this.chartMetric === 'SUM' && !this.chartValueColumn) {
      this.chartValueColumn = this.numericColumn();
      if (!this.chartValueColumn) { this.chartMetric = 'COUNT'; }
    }
    const request = {
      ...this.buildRequest(),
      chartGroupBy: this.chartGroupBy,
      chartMetric: this.chartMetric,
      chartValueColumn: this.chartMetric === 'SUM' ? this.chartValueColumn : undefined
    };
    this.reportService.previewChart(request).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success) {
        this.chartData = {
          labels: res.data.labels,
          datasets: [{ label: res.data.metric, data: res.data.values }]
        };
      } else {
        this.chartData = null;
      }
      this.cdr.markForCheck();
    });
  }

  /** The first column whose first row is a number, used as the default value for a SUM chart. */
  private numericColumn(): string {
    const row = this.table?.records[0];
    if (!row || !this.table) return '';
    const i = row.findIndex(cell => typeof cell === 'number');
    return i >= 0 ? this.table.columns[i] : '';
  }

  // ---- ready-made reports ----

  applyTemplate(template: ReportTemplate): void {
    const type = this.reportTypes.find(t => t.value === template.reportType);
    if (!type || this.isLocked(type)) return;
    this.selectedType = type;
    this.resetView();
    this.applyDefaultDates();
    this.selectedColumns = [...template.columns];
    this.sortBy = template.sortBy ?? '';
    this.sortDesc = template.sortDesc;
    this.loadTemplateColumns(template);
  }

  /** Loads once with all columns to learn the full list, then narrows to the template's columns. */
  private loadTemplateColumns(template: ReportTemplate): void {
    const picked = [...this.selectedColumns];
    this.selectedColumns = [];
    this.availableColumns = [];
    const sortBy = this.sortBy;
    this.sortBy = '';
    this.loadTableThen(() => {
      this.selectedColumns = picked;
      this.sortBy = sortBy;
      if (template.chartGroupBy) {
        this.chartGroupBy = template.chartGroupBy;
        this.chartMetric = template.chartMetric === 'SUM' ? 'SUM' : 'COUNT';
        this.chartValueColumn = template.chartValueColumn ?? '';
      }
      this.loadTable();
    });
  }

  private loadTableThen(done: () => void): void {
    if (!this.canGenerate) return;
    this.isLoadingTable = true;
    this.cdr.markForCheck();
    this.reportService.previewTable({ ...this.buildRequest(), page: 0, size: this.pageSize })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          this.isLoadingTable = false;
          if (res?.success) {
            this.availableColumns = [...res.data.columns];
            done();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.isLoadingTable = false; this.cdr.markForCheck(); }
      });
  }

  // ---- saved reports ----

  loadSaved(): void {
    this.reportService.listSavedReports().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.savedReports = res?.data ?? [];
      this.cdr.markForCheck();
    });
  }

  get savedByFolder(): { folder: string; reports: SavedReport[] }[] {
    const groups = new Map<string, SavedReport[]>();
    for (const r of this.savedReports) {
      const key = r.folder?.trim() || 'No folder';
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }
    return [...groups.entries()].map(([folder, reports]) => ({ folder, reports }));
  }

  saveCurrent(): void {
    if (!this.saveName.trim()) {
      this.showNotification('Give the report a name.');
      return;
    }
    const config: Record<string, any> = this.buildRequest();
    delete config['fromDate'];
    delete config['toDate'];
    delete config['asOfDate'];
    config['columns'] = this.selectedColumns;
    config['chartGroupBy'] = this.chartGroupBy || undefined;
    config['chartMetric'] = this.chartMetric;
    config['chartValueColumn'] = this.chartValueColumn || undefined;

    this.reportService.saveReport({
      id: this.savedId,
      name: this.saveName.trim(),
      folder: this.saveFolder.trim() || undefined,
      tags: this.saveTags.split(',').map(t => t.trim()).filter(Boolean),
      notes: this.saveNotes.trim() || undefined,
      shared: this.saveShared,
      config
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success) {
        this.savedId = res.data.id;
        this.showSavePanel = false;
        this.showNotification('Report saved.');
        this.loadSaved();
      }
      this.cdr.markForCheck();
    });
  }

  openSaved(report: SavedReport): void {
    const type = this.reportTypes.find(t => t.value === report.config['reportType']);
    if (!type || this.isLocked(type)) {
      this.showNotification('This saved report is not available for your login.');
      return;
    }
    this.selectedType = type;
    this.resetView();
    this.applyDefaultDates();
    this.savedId = report.id;
    this.saveName = report.name;
    this.saveFolder = report.folder ?? '';
    this.saveTags = (report.tags ?? []).join(', ');
    this.saveNotes = report.notes ?? '';
    this.saveShared = !!report.shared;
    const picked: string[] = report.config['columns'] ?? [];
    this.sortBy = report.config['sortBy'] ?? '';
    this.sortDesc = !!report.config['sortDesc'];
    this.chartGroupBy = report.config['chartGroupBy'] ?? '';
    this.chartMetric = report.config['chartMetric'] === 'SUM' ? 'SUM' : 'COUNT';
    this.chartValueColumn = report.config['chartValueColumn'] ?? '';
    this.showSaved = false;
    const sortBy = this.sortBy;
    this.sortBy = '';
    this.loadTableThen(() => {
      this.selectedColumns = picked.filter(c => this.availableColumns.includes(c));
      if (!this.selectedColumns.length) this.selectedColumns = [...this.availableColumns];
      this.sortBy = sortBy;
      this.loadTable();
    });
  }

  deleteSaved(report: SavedReport): void {
    if (!report.id) return;
    const id = report.id;
    this.confirmService.confirmDelete(`the saved report "${report.name ?? ''}"`).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(ok => {
      if (!ok) return;
      this.reportService.deleteSavedReport(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
        if (res?.success) {
          if (this.savedId === id) this.savedId = undefined;
          this.loadSaved();
        }
      });
    });
  }

  newReport(): void {
    this.resetView();
    this.saveName = this.saveFolder = this.saveTags = this.saveNotes = '';
    this.saveShared = false;
    this.applyDefaultDates();
    this.loadTable(true);
  }

  // ---- schedule e-mail ----

  /** Opens the schedule popup for the report as it is now (dates are filled in by the server on each run). */
  openSchedule(): void {
    const config = this.buildRequest();
    delete config['fromDate'];
    delete config['toDate'];
    delete config['asOfDate'];
    this.dialog.open(ScheduleDialogComponent, {
      width: '680px',
      maxWidth: '100vw',
      height: '100vh',
      position: { right: '0', top: '0' },
      panelClass: 'custom-dialog-container',
      autoFocus: false,
      data: { name: this.saveName || this.selectedType.label, config }
    });
  }

  // ---- download ----

  generateReport(format: ReportFormat = this.format): void {
    if (!this.canGenerate) {
      if (this.selectedType.dateMode === 'range-required' && (!this.fromDate || !this.toDate)) {
        this.showNotification('From and To dates are required for this report.');
      } else if (this.isDateRangeInvalid) {
        this.showNotification('End date must be after start date.');
      } else if (this.isDateRangeIncomplete) {
        this.showNotification('Provide both From and To dates, or leave both empty.');
      }
      return;
    }

    this.isGenerating = true;
    this.cdr.markForCheck();

    this.reportService.generateZesteReport({ ...this.buildRequest(), format }).subscribe({
      next: ({ blob, filename }) => {
        this.reportService.triggerDownload(blob, filename);
        this.isGenerating = false;
        this.showNotification('Report downloaded.');
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.isGenerating = false;
        this.showNotification(err?.message || 'Failed to generate report.');
        this.cdr.markForCheck();
      }
    });
  }

  private toIsoDate(date: Date | null): string {
    if (!date) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private showNotification(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      horizontalPosition: 'end',
      verticalPosition: 'top'
    });
  }
}
