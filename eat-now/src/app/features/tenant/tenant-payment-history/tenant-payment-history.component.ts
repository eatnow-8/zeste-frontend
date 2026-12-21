import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PaymentService } from '../../../shared/services/payment.service';
import { PaymentItem } from '../../finance/finance.model';
import { HISTORY_STATUSES, PaymentRowComponent } from '../payment-row/payment-row.component';
import { tenantBack } from '../tenant-back';

type HistoryFilter = 'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED' | 'REFUNDED';

interface MonthGroup { key: string; label: string; items: PaymentItem[]; }

/** Full-screen list of the resident's payments: filter chips, grouped by month, 20 at a time. */
@Component({
  selector: 'app-tenant-payment-history',
  standalone: true,
  imports: [CommonModule, PaymentRowComponent],
  templateUrl: './tenant-payment-history.component.html',
  styleUrls: ['../tenant-self.scss', './tenant-payment-history.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantPaymentHistoryComponent implements OnInit {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly paymentService = inject(PaymentService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly pageSize = 20;
  readonly filters: { value: HistoryFilter; label: string }[] = [
    { value: 'ALL', label: 'All' },
    { value: 'SUCCESS', label: 'Paid' },
    { value: 'PENDING', label: 'Pending' },
    { value: 'FAILED', label: 'Failed' },
    { value: 'REFUNDED', label: 'Refunded' }
  ];

  items: PaymentItem[] = [];
  groups: MonthGroup[] = [];
  filter: HistoryFilter = 'ALL';
  loading = false;
  loadFailed = false;
  hasMore = true;
  downloadingId: string | null = null;
  private page = 0;
  private loaded = 0;

  ngOnInit(): void {
    this.loadMore();
  }

  goBack(): void {
    tenantBack(this.router, this.location);
  }

  loadMore(): void {
    if (this.loading || !this.hasMore) return;
    this.loading = true;
    this.loadFailed = false;
    this.paymentService.getAllPayments(this.page, this.pageSize)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          const rows = res?.success ? res.data?.records ?? [] : [];
          this.loaded += rows.length;
          this.hasMore = rows.length > 0 && this.loaded < (res?.data?.totalCount ?? 0);
          this.page++;
          const seen = new Set(this.items.map(p => p.id));
          this.items = [...this.items, ...rows.filter(p => HISTORY_STATUSES.includes(p.status) && !seen.has(p.id))]
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          this.loading = false;
          this.rebuild();
        },
        // ApiService already shows the backend message.
        error: () => { this.loading = false; this.loadFailed = true; this.cdr.markForCheck(); }
      });
  }

  setFilter(f: HistoryFilter): void {
    this.filter = f;
    this.rebuild();
  }

  download(p: PaymentItem): void {
    if (this.downloadingId || !p.receiptNumber) return;
    this.downloadingId = p.id;
    this.paymentService.saveReceipt(p.id, p.receiptNumber);
    // saveReceipt shows its own errors; free the button shortly after the request starts.
    setTimeout(() => { this.downloadingId = null; this.cdr.markForCheck(); }, 1500);
    this.cdr.markForCheck();
  }

  trackById = (_: number, p: PaymentItem): string => p.id;
  trackByKey = (_: number, g: MonthGroup): string => g.key;

  private rebuild(): void {
    const rows = this.filter === 'ALL' ? this.items : this.items.filter(p => p.status === this.filter);
    const map = new Map<string, MonthGroup>();
    for (const p of rows) {
      const d = new Date(p.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (!map.has(key)) {
        map.set(key, { key, label: d.toLocaleString('en-IN', { month: 'long', year: 'numeric' }), items: [] });
      }
      map.get(key)!.items.push(p);
    }
    this.groups = [...map.values()];
    this.cdr.markForCheck();
  }
}
