import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, ViewEncapsulation, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { GstInvoice, GstInvoicesService } from '../../shared/services/gst-invoices.service';
import { TenantService } from '../../shared/services/tenant.service';
import { trackRow } from '../../common-library/utils/track-by';

/** GST invoices on monthly rent: pick a month, generate one per tenant, print it. The tenant's bill is not changed. */
@Component({
  selector: 'app-gst-invoices',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule],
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

  readonly trackRow = trackRow;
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
    this.service.list(this.month).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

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
          this.showForm = false;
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
