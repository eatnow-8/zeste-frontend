import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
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
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { FeedbackEntry, FeedbackKind, FeedbackService, ReferralStatus } from '../../shared/services/feedback.service';
import { TenantService } from '../../shared/services/tenant.service';
import { SIDE_PANEL_CONFIG, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { trackRow } from '../../common-library/utils/track-by';
import { filterRows } from '../../common-library/utils/search';

interface Option { id: string; label: string; }

const blank = (kind: FeedbackKind): FeedbackEntry => kind === 'FEEDBACK'
  ? { kind, tenantId: '', rating: 5, comment: '' }
  : { kind, referrerTenantId: '', referredName: '', referredPhone: '', status: 'NEW', rewardNote: '' };

/** Owner/staff view of resident feedback and referrals. */
@Component({
  selector: 'app-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule, EnCommonTableComponent, MatDialogModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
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

  @ViewChild('formDialog') formDialog!: TemplateRef<unknown>;
  private readonly dialog = inject(MatDialog);
  private ref?: MatDialogRef<unknown>;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  @ViewChild('detailsTpl', { static: true }) detailsTpl!: TemplateRef<unknown>;
  @ViewChild('tenantTpl', { static: true }) tenantTpl!: TemplateRef<unknown>;
  columns: TableColumn[] = [];
  currentPage = 1;
  pageSize = 10;
  readonly pageSizeOptions = [5, 10, 25];
  search = '';
  get filtered() { return filterRows(this.entries, this.search); }
  get pagedRows(): FeedbackEntry[] { const i = (this.currentPage - 1) * this.pageSize; return this.filtered.slice(i, i + this.pageSize); }
  goToPage(n: number): void { this.currentPage = n; this.cdr.markForCheck(); }
  onPageSizeChange(n: number): void { this.pageSize = n; this.currentPage = 1; this.cdr.markForCheck(); }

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
    this.columns = [
      { key: 'kind', header: 'Kind', type: 'text', cssClass: 'f-14-m', valueGetter: (r: FeedbackEntry) => r.kind === 'FEEDBACK' ? 'Feedback' : 'Referral' },
      { key: 'resident', header: 'Tenant', type: 'template', cellTemplate: this.tenantTpl },
      { key: 'details', header: 'Details', type: 'template', cellTemplate: this.detailsTpl },
      { key: 'status', header: 'Status', type: 'status', valueGetter: (r: FeedbackEntry) => r.kind === 'REFERRAL' && r.status ? r.status.charAt(0) + r.status.slice(1).toLowerCase() : 'Received',
        statusClassMap: { Received: 'status-active', New: 'status-pending', Joined: 'status-active', Rewarded: 'status-active' } },
      { key: 'actions', header: 'Actions', type: 'actions' }
    ];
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
    this.currentPage = 1;
    this.isLoading = true;
    this.service.list(this.filterKind).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.entries = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.entries = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(kind: FeedbackKind): void { this.form = blank(kind); this.open(); }

  edit(e: FeedbackEntry): void {
    this.form = { ...e, tenantId: e.tenantId ?? '', referrerTenantId: e.referrerTenantId ?? '' };
    this.open();
  }

  cancel(): void { this.closeForm(); }

  closeForm(): void { this.ref?.close(); this.form = null; this.cdr.markForCheck(); }

  private open(): void {
    this.ref = this.dialog.open(this.formDialog, SIDE_PANEL_CONFIG);
    // backdrop/Esc close also clears the form state
    this.ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.form = null; this.cdr.markForCheck(); });
  }

  get canSave(): boolean {
    const f = this.form;
    if (!f || this.isSaving || f.kind === 'FEEDBACK') return false; // feedback is read only
    return !!f.referredName?.trim();
  }

  save(): void {
    if (!this.form || !this.canSave) return;
    this.isSaving = true;
    this.service.save(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.closeForm();
          this.snack.open('Saved', undefined, { duration: 3000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
