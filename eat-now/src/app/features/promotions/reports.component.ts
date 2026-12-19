import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { PromotionsAdminService } from './promotions-admin.service';
import { PromoCampaign, PromoPartner, PromoReport, PromoReportRequest } from './promotions.models';

const iso = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

@Component({
  selector: 'app-promo-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule],
  templateUrl: './reports.component.html',
  styleUrls: ['./promotions.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PromoReportsComponent implements OnInit {
  private readonly service = inject(PromotionsAdminService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  from = iso(new Date(Date.now() - 29 * 86400000));
  to = iso(new Date());
  campaignId = '';
  partnerId = '';
  campaigns: PromoCampaign[] = [];
  partners: PromoPartner[] = [];
  report: PromoReport | null = null;
  maxDay = 1;
  isLoading = false;
  isExporting = false;

  ngOnInit(): void {
    this.service.list({ page: 0, size: 200 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: r => { this.campaigns = r.data?.records ?? []; this.cdr.markForCheck(); }, error: () => undefined });
    this.service.partners({ page: 0, size: 200 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: r => { this.partners = r.data?.records ?? []; this.cdr.markForCheck(); }, error: () => undefined });
    this.run();
  }

  get rangeError(): string {
    if (!this.from || !this.to) return 'Choose a start and an end date.';
    if (this.to < this.from) return 'The end date must be after the start date.';
    const days = (new Date(this.to).getTime() - new Date(this.from).getTime()) / 86400000;
    return days > 366 ? 'The date range can be at most 366 days.' : '';
  }

  private request(): PromoReportRequest {
    return { from: this.from, to: this.to, campaignId: this.campaignId || undefined, partnerId: this.partnerId || undefined };
  }

  run(): void {
    if (this.rangeError) return;
    this.isLoading = true;
    this.service.report(this.request()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isLoading = false;
        this.report = res.success ? res.data : null;
        this.maxDay = Math.max(1, ...(this.report?.byDay ?? []).map(d => Math.max(d.impressions, d.clicks)));
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  download(): void {
    if (this.rangeError || this.isExporting) return;
    this.isExporting = true;
    this.service.exportCsv(this.request()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isExporting = false;
        if (res.success && res.data) {
          const url = URL.createObjectURL(new Blob([res.data.csv], { type: 'text/csv;charset=utf-8' }));
          const a = document.createElement('a');
          a.href = url; a.download = res.data.filename || 'promotions.csv'; a.click();
          URL.revokeObjectURL(url);
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isExporting = false; this.cdr.markForCheck(); }
    });
  }
}
