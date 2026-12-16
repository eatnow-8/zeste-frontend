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
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { ChartConfiguration, ChartData, ChartType } from 'chart.js';

import { ReportCell, ReportService, ReportTable, ReportTemplate, SavedReport, ScheduledReport } from '../../shared/services/report.service';
import { LoginService } from '../../auth/login.service';
import { trackRow } from '../../common-library/utils/track-by';

type ReportFormat = 'XLSX' | 'PDF';
type ZesteReportType = 'EXPENSE' | 'REVENUE' | 'PAYMENT' | 'RESIDENT' | 'OCCUPANCY' | 'SERVICE_REQUEST';

interface ReportTypeOption {
  value: ZesteReportType;
  label: string;
  description: string;
  icon: string;
  /** Which date filter this report type needs. */
  dateMode: 'range-required' | 'range-optional' | 'as-of-optional' | 'none';
  restricted: boolean;
}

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
    BaseChartDirective
  ],
  providers: [provideCharts(withDefaultRegisterables())]
})
export class ReportsComponent implements OnInit {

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
      restricted: false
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
  readonly pageSize = 50;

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

  // ---- schedule e-mail ----
  showSchedule = false;
  schedules: ScheduledReport[] = [];
  schedId: string | undefined;
  schedName = '';
  schedFrequency: ScheduledReport['frequency'] = 'WEEKLY';
  schedDayOfWeek = 1;
  schedDayOfMonth = 1;
  schedTime = '08:00';
  schedFormat: ReportFormat = 'XLSX';
  schedMode: 'WHOLE' | 'NEW_ONLY' = 'WHOLE';
  schedEmails: string[] = [];
  schedEmailInput = '';
  readonly weekDays = [
    { v: 1, l: 'Mon' }, { v: 2, l: 'Tue' }, { v: 3, l: 'Wed' }, { v: 4, l: 'Thu' },
    { v: 5, l: 'Fri' }, { v: 6, l: 'Sat' }, { v: 7, l: 'Sun' }
  ];
  readonly frequencies: ScheduledReport['frequency'][] = ['ONCE', 'DAILY', 'WEEKLY', 'MONTHLY'];
  readonly trackRow = trackRow;
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private reportService: ReportService,
    private loginService: LoginService,
    private snackBar: MatSnackBar,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.canAccessFinancialReports = this.loginService.hasAnyRole(FINANCIAL_ROLES);
    if (this.isLocked(this.selectedType)) {
      const firstUnlocked = this.reportTypes.find(type => !this.isLocked(type));
      if (firstUnlocked) {
        this.selectedType = firstUnlocked;
      }
    }
    this.reportService.getTemplates().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.templates = res?.data ?? [];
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

  changePage(delta: number): void {
    this.page = Math.max(0, this.page + delta);
    this.loadTable();
  }

  get hasNextPage(): boolean {
    return !!this.table && (this.page + 1) * this.pageSize < this.table.totalCount;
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
    if (!type || this.isLocked(type)) return;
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
    this.reportService.deleteSavedReport(report.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success) {
        if (this.savedId === report.id) this.savedId = undefined;
        this.loadSaved();
      }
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

  openSchedule(): void {
    this.showSchedule = !this.showSchedule;
    if (this.showSchedule) {
      if (!this.schedName) this.schedName = this.saveName || this.selectedType.label;
      this.loadSchedules();
    }
  }

  loadSchedules(): void {
    this.reportService.listSchedules().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.schedules = res?.data ?? [];
      this.cdr.markForCheck();
    });
  }

  addEmail(): void {
    for (const raw of this.schedEmailInput.split(/[,;\s]+/)) {
      const email = raw.trim();
      if (!email) continue;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        this.showNotification(`Not a valid e-mail address: ${email}`);
        return;
      }
      if (this.schedEmails.length >= 15) {
        this.showNotification('At most 15 e-mail addresses.');
        return;
      }
      if (!this.schedEmails.includes(email)) this.schedEmails = [...this.schedEmails, email];
    }
    this.schedEmailInput = '';
  }

  removeEmail(email: string): void {
    this.schedEmails = this.schedEmails.filter(e => e !== email);
  }

  /** One-line summary shown under the form, e.g. "Every Monday at 08:00 as Excel". */
  get scheduleSummary(): string {
    const when = this.schedFrequency === 'WEEKLY' ? `Every ${this.weekDays[this.schedDayOfWeek - 1].l}`
      : this.schedFrequency === 'MONTHLY' ? `On day ${this.schedDayOfMonth} of every month`
      : this.schedFrequency === 'DAILY' ? 'Every day' : 'Once';
    return `${when} at ${this.schedTime} IST as ${this.schedFormat === 'PDF' ? 'PDF' : 'Excel'}`;
  }

  saveSchedule(sendNow = false): void {
    this.addEmail();
    if (!this.schedEmails.length) {
      this.showNotification('Add at least one e-mail address.');
      return;
    }
    const config: Record<string, any> = this.buildRequest();
    delete config['fromDate'];
    delete config['toDate'];
    delete config['asOfDate'];
    config['format'] = this.schedFormat;

    this.reportService.saveSchedule({
      id: this.schedId,
      name: this.schedName.trim() || this.selectedType.label,
      config,
      frequency: this.schedFrequency,
      dayOfWeek: this.schedFrequency === 'WEEKLY' ? this.schedDayOfWeek : undefined,
      dayOfMonth: this.schedFrequency === 'MONTHLY' ? this.schedDayOfMonth : undefined,
      time: this.schedTime,
      recipients: this.schedEmails,
      sendMode: this.schedMode,
      active: true
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (!res?.success) return;
      this.schedId = res.data.id;
      this.showNotification('Schedule saved.');
      if (sendNow && res.data.id) {
        this.reportService.runScheduleNow(res.data.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(run => {
          if (run?.success) this.showNotification(run.data.lastStatus || 'Sent.');
          this.loadSchedules();
        });
      } else {
        this.loadSchedules();
      }
      this.cdr.markForCheck();
    });
  }

  deleteSchedule(s: ScheduledReport): void {
    if (!s.id) return;
    this.reportService.deleteSchedule(s.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      if (res?.success) {
        if (this.schedId === s.id) this.schedId = undefined;
        this.loadSchedules();
      }
    });
  }

  // ---- download ----

  generateReport(format: ReportFormat = this.format): void {
    if (!this.canGenerate) {
      if (this.selectedType.dateMode === 'range-required' && (!this.fromDate || !this.toDate)) {
        this.showNotification('From and To dates are required for this report.');
      } else if (this.isDateRangeInvalid) {
        this.showNotification('From date must be before To date.');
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
