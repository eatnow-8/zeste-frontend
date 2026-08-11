import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit } from '@angular/core';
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

import { ReportService } from '../../shared/services/report.service';
import { LoginService } from '../../auth/login.service';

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
    MatTooltipModule
  ]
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
    this.fromDate = null;
    this.toDate = null;
    this.asOfDate = null;
    this.cdr.markForCheck();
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

  generateReport(): void {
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

    const requestObject: Record<string, any> = {
      reportType: this.selectedType.value,
      format: this.format
    };

    if (this.selectedType.dateMode === 'range-required' || (this.selectedType.dateMode === 'range-optional' && this.fromDate && this.toDate)) {
      requestObject['fromDate'] = this.toIsoDate(this.fromDate);
      requestObject['toDate'] = this.toIsoDate(this.toDate);
    } else if (this.selectedType.dateMode === 'as-of-optional' && this.asOfDate) {
      requestObject['asOfDate'] = this.toIsoDate(this.asOfDate);
    }

    this.isGenerating = true;
    this.cdr.markForCheck();

    this.reportService.generateZesteReport(requestObject).subscribe({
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
