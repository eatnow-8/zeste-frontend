import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { FeedbackEntry, FeedbackKind, FeedbackService, ReferralStatus } from '../../shared/services/feedback.service';
import { TenantService } from '../../shared/services/tenant.service';
import { trackRow } from '../../common-library/utils/track-by';

interface Option { id: string; label: string; }

const blank = (kind: FeedbackKind): FeedbackEntry => kind === 'FEEDBACK'
  ? { kind, tenantId: '', rating: 5, comment: '' }
  : { kind, referrerTenantId: '', referredName: '', referredPhone: '', status: 'NEW', rewardNote: '' };

/** Owner/staff view of resident feedback and referrals. */
@Component({
  selector: 'app-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './feedback.component.html',
  styleUrl: './feedback.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FeedbackComponent implements OnInit {
  private readonly service = inject(FeedbackService);
  private readonly tenants = inject(TenantService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly statuses: ReferralStatus[] = ['NEW', 'JOINED', 'REWARDED'];
  readonly ratings = [1, 2, 3, 4, 5];
  filterKind: FeedbackKind | '' = '';
  entries: FeedbackEntry[] = [];
  tenantOptions: Option[] = [];
  form: FeedbackEntry | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Feedback & referrals', url: '/core/feedback' }
    ]);
    this.load();
    // shortcut: first 200 residents only, upgrade to a search picker for bigger hostels.
    this.tenants.getTenants(0, 200).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.tenantOptions = (res?.data?.records ?? []).map((t: any) => ({ id: t.id, label: t.fullName }));
      this.cdr.markForCheck();
    });
  }

  load(): void {
    this.isLoading = true;
    this.service.list(this.filterKind).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.entries = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.entries = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(kind: FeedbackKind): void { this.form = blank(kind); }

  edit(e: FeedbackEntry): void {
    this.form = { ...e, tenantId: e.tenantId ?? '', referrerTenantId: e.referrerTenantId ?? '' };
  }

  cancel(): void { this.form = null; }

  get canSave(): boolean {
    const f = this.form;
    if (!f || this.isSaving) return false;
    return f.kind === 'FEEDBACK' ? !!f.rating : !!f.referredName?.trim();
  }

  save(): void {
    if (!this.form || !this.canSave) return;
    this.isSaving = true;
    this.service.save(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.form = null;
          this.snack.open('Saved', undefined, { duration: 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
