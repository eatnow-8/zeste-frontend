import { SIDE_PANEL_CONFIG } from '../../../shared/utils/form-panel';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  TemplateRef,
  ViewChild,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Subscription, catchError, of } from 'rxjs';
import { LoginService } from '../../../auth/login.service';
import { BranchService } from '../../../common-library/services/branch.service';
import { PoliceStatus, Tenant } from '../../../common-library/model';
import { EnCommonTableComponent, TableColumn } from '../../../shared/en-common-table/en-common-table.component';
import { BreadcrumbService } from '../../../shared/services/breadcrumb.service';
import { TenantService } from '../../../shared/services/tenant.service';
import { ClientOnboardingService } from '../../../core/outlet-onboarding/services/client-onboarding.service';
import { missingDetails, policeFormHtml, PoliceFormHostel, printHtml } from '../police-form';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { PoliceDialogData, PoliceUpdateDialogComponent } from './police-update-dialog.component';
import { PoliceRow, PoliceVerificationService } from './police-verification.service';
import { LiveSearchDirective } from '../../../common-library/directives/live-search.directive';

/** Days after check-in before an unsubmitted tenant is flagged. Our reminder, not a legal limit. */
const OVERDUE_AFTER_DAYS = 7;

@Component({
  selector: 'app-police-verification',
  standalone: true,
  imports: [LiveSearchDirective, CommonModule, FormsModule, MatCardModule, MatCheckboxModule, MatDialogModule, EnCommonTableComponent],
  templateUrl: './police-verification.component.html',
  styleUrl: '../stays/stays.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PoliceVerificationComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly police = inject(PoliceVerificationService);
  private readonly tenants = inject(TenantService);
  private readonly onboarding = inject(ClientOnboardingService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly branches = inject(BranchService);
  private readonly login = inject(LoginService);
  readonly canEditResidents = this.login.hasPermission('RESIDENTS', 'EDIT');
  /** Branch names by id; only an owner with branches gets the column. */
  private branchNames = new Map<string, string>();
  private mainName = 'Main';

  @ViewChild('personTpl', { static: true }) personTpl!: TemplateRef<unknown>;
  @ViewChild('waitingTpl', { static: true }) waitingTpl!: TemplateRef<unknown>;
  @ViewChild('nationalityTpl', { static: true }) nationalityTpl!: TemplateRef<unknown>;
  @ViewChild('actionTpl', { static: true }) actionTpl!: TemplateRef<unknown>;

  readonly tabs: { status: PoliceStatus; label: string }[] = [
    { status: 'NOT_STARTED', label: 'Not started' },
    { status: 'SUBMITTED', label: 'Submitted' },
    { status: 'VERIFIED', label: 'Verified' },
    { status: 'NEEDS_ACTION', label: 'Needs action' }
  ];
  readonly pageSizeOptions = [10, 25, 50];

  columns: TableColumn[] = [];
  status: PoliceStatus = 'NOT_STARTED';
  search = '';
  includePast = false;
  page = 1;
  pageSize = 10;
  loading = false;
  loadFailed = false;
  rows: PoliceRow[] = [];
  total = 0;
  /** Ids ticked on the page being shown. */
  readonly selected = new Set<string>();
  counts: Partial<Record<PoliceStatus, number>> = {};
  private request?: Subscription;

  ngOnInit(): void {
    this.columns = [
      { key: 'fullName', header: 'Tenant', type: 'template', cellTemplate: this.personTpl },
      { key: 'nationality', header: 'Nationality', type: 'template', cellTemplate: this.nationalityTpl },
      { key: 'roomNumber', header: 'Room', type: 'text', valueGetter: (r: PoliceRow) => r.roomNumber || '-' },
      { key: 'checkInDate', header: 'Checked in', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'waiting', header: 'Waiting', type: 'template', cellTemplate: this.waitingTpl },
      {
        key: 'referenceNumber',
        header: 'Acknowledgement no.',
        type: 'text',
        valueGetter: (r: PoliceRow) => r.referenceNumber || '-'
      },
      { key: 'submittedOn', header: 'Submitted on', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'action', header: '', type: 'template', cellTemplate: this.actionTpl }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Police verification', url: '/core/tenant/police-verification' }
    ]);
    this.loadBranches();
    this.load();
  }

  private loadBranches(): void {
    const session = this.login.getUserSession();
    if (!session?.clientId || session.childId || !this.login.hasPermission('BRANCHES', 'VIEW')) return;
    this.onboarding
      .getMyOnboarding()
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => {
        this.mainName = res?.data?.records?.[0]?.hostelName || this.mainName;
        this.cdr.markForCheck();
      });
    this.branches
      .getAllBranches(session.clientId, 0, 100)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => {
        const list = res?.data?.branches;
        if (!list?.length) return;
        this.branchNames = new Map(list.map(b => [b.childId, b.hostelName]));
        this.columns = [
          this.columns[0],
          { key: 'branch', header: 'Branch', type: 'text', valueGetter: (r: PoliceRow) => this.branchName(r) },
          ...this.columns.slice(1)
        ];
        this.cdr.markForCheck();
      });
  }

  branchName(row: PoliceRow): string {
    return row.childClientId ? this.branchNames.get(row.childClientId) || 'Branch' : this.mainName;
  }

  setStatus(status: PoliceStatus): void {
    this.status = status;
    this.load(1);
  }

  load(page = this.page): void {
    this.page = page;
    this.loading = true;
    this.loadFailed = false;
    this.selected.clear();
    this.cdr.markForCheck();
    this.request?.unsubscribe();
    this.request = this.police
      .list({
        status: this.status,
        search: this.search.trim(),
        includePast: this.includePast,
        page: page - 1,
        size: this.pageSize
      })
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(res => {
        const data = res?.success ? res.data : null;
        this.loadFailed = !data;
        this.rows = data?.records ?? [];
        this.total = data?.totalCount ?? 0;
        this.counts = data?.counts ?? {};
        this.selected.clear();
        // A bulk change can empty the last page: step back to the one that still exists.
        if (!this.rows.length && this.total && page > 1) {
          this.load(Math.ceil(this.total / this.pageSize));
          return;
        }
        this.loading = false;
        this.cdr.markForCheck();
      });
  }

  daysSinceCheckIn(row: PoliceRow): number {
    return Math.max(0, Math.floor((Date.now() - new Date(`${row.checkInDate}T00:00:00`).getTime()) / 86_400_000));
  }

  isOverdue(row: PoliceRow): boolean {
    return (
      (row.status === 'NOT_STARTED' || row.status === 'NEEDS_ACTION') && this.daysSinceCheckIn(row) > OVERDUE_AFTER_DAYS
    );
  }

  isForeign(row: PoliceRow): boolean {
    const nationality = (row.nationality || '').trim();
    return !!nationality && !/^(india|indian)$/i.test(nationality);
  }

  get allSelected(): boolean {
    return !!this.rows.length && this.selected.size === this.rows.length;
  }

  toggle(id: string, on: boolean): void {
    if (on) this.selected.add(id);
    else this.selected.delete(id);
  }

  toggleAll(on: boolean): void {
    this.rows.forEach(r => this.toggle(r.id, on));
  }

  update(row: PoliceRow): void {
    this.openDialog({ rows: [row], status: row.status });
  }

  updateSelected(status: PoliceStatus): void {
    const rows = this.rows.filter(r => this.selected.has(r.id));
    if (rows.length) this.openDialog({ rows, status });
  }

  private openDialog(data: PoliceDialogData): void {
    this.dialog
      .open(PoliceUpdateDialogComponent, { ...SIDE_PANEL_CONFIG, data })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(saved => {
        if (saved) this.load();
      });
  }

  /** The list carries no ID numbers or address, so the full record is fetched only for printing. */
  print(row: PoliceRow): void {
    this.tenants
      .getTenantById(row.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(res => {
        const tenant: Tenant | null | undefined = res?.success ? res.data : null;
        if (!tenant) return;
        const missing = missingDetails(tenant);
        if (!missing.length) {
          this.printForm(row, tenant);
          return;
        }
        this.confirm
          .confirm(
            'Details are missing',
            `${row.fullName} has no ${missing.join(', ')}. These will be empty on the form.`,
            { confirmText: 'Print anyway' }
          )
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe(ok => {
            if (ok) this.printForm(row, tenant);
          });
      });
  }

  private printForm(row: PoliceRow, tenant: Tenant): void {
    this.onboarding
      .inquiryOnboardingByClientId(row.childClientId || row.clientId)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(found => {
        const h = found?.success ? found.data : null;
        const hostel: PoliceFormHostel = h
          ? {
              hostelName: h.hostelName,
              address: [h.addressLine1, h.addressLine2, h.city, h.state, h.pincode].filter(Boolean).join(', ')
            }
          : {};
        printHtml(policeFormHtml(tenant, hostel));
      });
  }
}
