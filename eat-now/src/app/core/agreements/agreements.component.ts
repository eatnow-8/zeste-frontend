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
import { Agreement, AgreementStatus, AgreementsService } from '../../shared/services/agreements.service';
import { TenantService } from '../../shared/services/tenant.service';
import { trackRow } from '../../common-library/utils/track-by';

const BLANK: Agreement = { tenantId: '', startDate: '', endDate: '', monthlyRent: 0, deposit: 0, lockInMonths: 0, terms: '', status: 'DRAFT' };

/** Rent agreements per tenant. Signing is recorded by the owner (no e-sign); the preview can be printed. */
@Component({
  selector: 'app-agreements',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressSpinnerModule],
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
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly statuses: AgreementStatus[] = ['DRAFT', 'SENT', 'SIGNED', 'EXPIRED'];
  rows: Agreement[] = [];
  tenants: { id: string; name: string }[] = [];
  statusFilter = '';
  form: Agreement | null = null;
  preview: Agreement | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Rent agreements', url: '/core/agreements' }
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
    this.service.list(this.statusFilter).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(): void { this.form = { ...BLANK }; this.preview = null; }
  edit(a: Agreement): void { this.form = { ...a }; this.preview = null; }
  show(a: Agreement): void { this.preview = a; this.form = null; }
  print(): void { window.print(); }

  get formError(): string {
    const f = this.form;
    if (!f) return '';
    if (!f.tenantId) return 'Choose a tenant';
    if (!f.startDate || !f.endDate) return 'Enter the start and end dates';
    if (f.endDate <= f.startDate) return 'The end date must be after the start date';
    if (f.monthlyRent === null || Number(f.monthlyRent) < 0) return 'Enter the monthly rent';
    if (f.status === 'SIGNED' && !f.signedBy?.trim()) return 'Enter who signed';
    return '';
  }

  save(): void {
    if (!this.form || this.formError) return;
    this.isSaving = true;
    this.service.save({ ...this.form, monthlyRent: Number(this.form.monthlyRent), deposit: Number(this.form.deposit || 0),
      lockInMonths: Number(this.form.lockInMonths || 0) }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Agreement saved', undefined, { duration: 3000 });
          this.form = null;
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
