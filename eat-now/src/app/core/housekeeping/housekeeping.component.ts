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
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { HousekeepingService, HousekeepingTask, TaskStatus, TaskType } from '../../shared/services/housekeeping.service';
import { RoomService } from '../../shared/services/room.service';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { TenantService } from '../../shared/services/tenant.service';
import { SIDE_PANEL_CONFIG, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { trackRow } from '../../common-library/utils/track-by';
import { filterRows } from '../../common-library/utils/search';

interface Option { id: string; label: string; }

const blank = (): HousekeepingTask => ({ title: '', type: '' as TaskType, status: '' as TaskStatus, roomId: null, assignedTo: '', dueDate: '', notes: '', damageCharge: null, tenantId: null });

/** Cleaning, maintenance and inspection jobs, with an optional damage charge that is recorded only. */
@Component({
  selector: 'app-housekeeping',
  standalone: true,
  imports: [CommonModule, FormsModule, EnCommonTableComponent, MatDialogModule, MatDatepickerModule, MatNativeDateModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './housekeeping.component.html',
  styleUrl: './housekeeping.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HousekeepingComponent implements OnInit {
  private readonly service = inject(HousekeepingService);
  private readonly rooms = inject(RoomService);
  private readonly tenants = inject(TenantService);
  private readonly api = inject(ApiService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('formDialog') formDialog!: TemplateRef<unknown>;
  private readonly dialog = inject(MatDialog);
  private ref?: MatDialogRef<unknown>;
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  @ViewChild('taskTpl', { static: true }) taskTpl!: TemplateRef<unknown>;
  @ViewChild('damageTpl', { static: true }) damageTpl!: TemplateRef<unknown>;
  @ViewChild('dueTpl', { static: true }) dueTpl!: TemplateRef<unknown>;
  columns: TableColumn[] = [];
  currentPage = 1;
  pageSize = 10;
  readonly pageSizeOptions = [5, 10, 25];
  search = '';
  /** Searches only what the list shows. */
  get filtered(): HousekeepingTask[] {
    return this.tasks.filter(t => filterRows([{
      title: t.title, notes: t.notes, type: this.pretty(t.type), room: t.roomLabel, assignedTo: t.assignedTo,
      due: t.dueDate, status: this.pretty(t.status), damage: [t.damageCharge, this.money(t.damageCharge)], tenant: t.tenantName
    }], this.search).length);
  }
  money(v: number | null | undefined): string {
    return v == null ? '–' : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  isPast(day: string | null | undefined): boolean { return !!day && day < toIsoDate(new Date()); }
  isOverdue(t: HousekeepingTask): boolean { return t.status !== 'DONE' && this.isPast(t.dueDate); }
  get damageInvalid(): boolean {
    const v = this.form?.damageCharge;
    return v != null && String(v) !== '' && (!/^\d+(\.\d{1,2})?$/.test(String(v)) || Number(v) > 10_000_000);
  }
  loadError = false;
  get pagedRows(): HousekeepingTask[] { const i = (this.currentPage - 1) * this.pageSize; return this.filtered.slice(i, i + this.pageSize); }
  goToPage(n: number): void { this.currentPage = n; this.cdr.markForCheck(); }
  onPageSizeChange(n: number): void { this.pageSize = n; this.currentPage = 1; this.cdr.markForCheck(); }

  readonly trackRow = trackRow;
  readonly types: TaskType[] = ['CLEANING', 'MAINTENANCE', 'INSPECTION'];
  readonly statuses: TaskStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
  filterStatus: TaskStatus | '' = '';
  filterType: TaskType | '' = '';
  tasks: HousekeepingTask[] = [];
  roomOptions: Option[] = [];
  tenantOptions: Option[] = [];
  form: HousekeepingTask | null = null;
  staffOptions: string[] = [];
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.columns = [
      { key: 'title', header: 'Task', type: 'template', cellTemplate: this.taskTpl },
      { key: 'type', header: 'Type', type: 'text', cssClass: 'f-14-r', valueGetter: (r: HousekeepingTask) => this.pretty(r.type) },
      { key: 'roomLabel', header: 'Room', type: 'text', cssClass: 'f-14-r' },
      { key: 'assignedTo', header: 'Assigned to', type: 'text', cssClass: 'f-14-r' },
      { key: 'dueDate', header: 'Due', type: 'template', cellTemplate: this.dueTpl, cssClass: 'f-14-r' },
      { key: 'status', header: 'Status', type: 'status', valueGetter: (r: HousekeepingTask) => this.pretty(r.status),
        statusClassMap: { Open: 'status-pending', 'In progress': 'status-pending', Done: 'status-active' } },
      { key: 'damageCharge', header: 'Damage (₹)', type: 'template', cellTemplate: this.damageTpl },
      { key: 'actions', header: 'Actions', type: 'actions' }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Housekeeping', url: '/core/housekeeping' }
    ]);
    this.load();
    // shortcut: first 200 rooms/residents only, upgrade to a search picker for bigger hostels.
    this.rooms.getRooms(0, 200).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.roomOptions = (res?.data?.records ?? []).map((r: any) => ({ id: r.id, label: r.roomNumber }));
      this.cdr.markForCheck();
    });
    // Only staff with the housekeeping role can be assigned a task. Silent: "No data found" when there are none is not an error here.
    this.api.doPost<{ data?: { records?: { firstName?: string; lastName?: string }[] } }>(APIPath.STAFF_SEARCH,
      { preference: 'YOURS', requestObject: { filters: { role: 'HOUSEKEEPING' }, page: 0, size: 200 } }, true)
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
        this.staffOptions = (res?.data?.records ?? []).map(s => `${s.firstName ?? ''} ${s.lastName ?? ''}`.trim()).filter(Boolean);
        this.cdr.markForCheck();
      });
    this.tenants.getTenants(0, 200).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.tenantOptions = (res?.data?.records ?? []).map((t: any) => ({ id: t.id, label: t.fullName }));
      this.cdr.markForCheck();
    });
  }

  /** Housekeeping staff, plus a name already on the task that is no longer in the list (old tasks typed a name by hand). */
  get assignees(): string[] {
    const cur = this.form?.assignedTo;
    return cur && !this.staffOptions.includes(cur) ? [cur, ...this.staffOptions] : this.staffOptions;
  }

  /** 'IN_PROGRESS' -> 'In progress', 'OPEN' -> 'Open'. */
  pretty(v: string): string { const t = v.replace(/_/g, ' ').toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }

  load(): void {
    this.currentPage = 1;
    this.isLoading = true;
    this.loadError = false;
    this.service.list({ status: this.filterStatus, type: this.filterType }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.tasks = res.data ?? []; this.loadError = res.success === false; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.tasks = []; this.loadError = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(): void { this.form = blank(); this.open(); }

  edit(t: HousekeepingTask): void {
    this.form = { ...t, roomId: t.roomId ?? null, tenantId: t.tenantId ?? null, assignedTo: t.assignedTo ?? '', dueDate: t.dueDate ?? '', notes: t.notes ?? '' };
    this.open();
  }

  cancel(): void { this.closeForm(); }

  closeForm(): void { this.ref?.close(); this.form = null; this.cdr.markForCheck(); }

  private open(): void {
    // a click outside must not throw away what was typed
    this.ref = this.dialog.open(this.formDialog, { ...SIDE_PANEL_CONFIG, disableClose: true });
    this.ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.form = null; this.cdr.markForCheck(); });
  }

  get canSave(): boolean {
    return !!this.form?.title?.trim() && !!this.form.type && !this.isSaving && !this.damageInvalid;
  }

  save(): void {
    if (!this.form || !this.canSave) return;
    const f = this.form;
    this.isSaving = true;
    this.service.save({ ...f, status: f.status || 'OPEN', damageCharge: f.damageCharge === null || f.damageCharge === ('' as any) ? null : Number(f.damageCharge) })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => {
          this.isSaving = false;
          if (res.success) {
            this.closeForm();
            this.snack.open('Task saved', undefined, { duration: 3000 });
            this.load();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.isSaving = false; this.cdr.markForCheck(); }
      });
  }
}
