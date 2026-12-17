import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Input, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChartConfiguration, ChartData } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { InsightsService, InsightsSummary } from '../../shared/services/insights.service';
import { trackRow } from '../../common-library/utils/track-by';

/** Owner insights: occupancy, collection, overdue, move-outs and money in/out for one month. */
@Component({
  selector: 'app-insights',
  standalone: true,
  imports: [CommonModule, FormsModule, BaseChartDirective],
  templateUrl: './insights.component.html',
  styleUrl: './insights.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InsightsComponent implements OnInit {
  private readonly service = inject(InsightsService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  /** Shown inside the dashboard: no page padding and the dashboard keeps its own breadcrumb. */
  @Input() embedded = false;
  readonly trackRow = trackRow;
  month = new Date().toISOString().slice(0, 7);
  data: InsightsSummary | null = null;
  isLoading = false;

  revenueData: ChartData<'bar'> = { labels: [], datasets: [] };
  /** Charts with nothing to plot are hidden. */
  get hasRevenue(): boolean { return !!this.data?.revenueByMonth.some(r => r.amount > 0); }
  get hasMoney(): boolean { return !!this.data && (this.data.monthIncome > 0 || this.data.monthExpense > 0); }
  moneyData: ChartData<'bar'> = { labels: [], datasets: [] };
  readonly chartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true } }
  };

  ngOnInit(): void {
    if (!this.embedded) {
      this.breadcrumbs.setBreadcrumbs([
        { label: 'Home', url: '/core/dashboard' },
        { label: 'Insights', url: '/core/insights' }
      ]);
    }
    this.load();
  }

  load(): void {
    if (!this.month) return;
    this.isLoading = true;
    this.service.summary(this.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.data = res.data ?? null;
        const d = this.data;
        this.revenueData = {
          labels: d?.revenueByMonth.map(r => r.month) ?? [],
          datasets: [{ data: d?.revenueByMonth.map(r => r.amount) ?? [], backgroundColor: '#4f7cff' }]
        };
        this.moneyData = {
          labels: ['Income', 'Expenses'],
          datasets: [{ data: d ? [d.monthIncome, d.monthExpense] : [], backgroundColor: ['#2e9e6b', '#e5604d'] }]
        };
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.data = null; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }
}
