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
import { TenantService } from '../../shared/services/tenant.service';
import { SIDE_PANEL_CONFIG, toDate, toIsoDate } from '../../shared/utils/form-panel';
import { trackRow } from '../../common-library/utils/track-by';

interface Option { id: string; label: string; }

const blank = (): HousekeepingTask => ({ title: '', type: 'CLEANING', status: 'OPEN', roomId: '', assignedTo: '', dueDate: '', notes: '', damageCharge: null, tenantId: '' });

/** Cleaning, maintenance and inspection jobs, with an optional damage charge that is recorded only. */
@Component({
  selector: 'app-housekeeping',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatDatepickerModule, MatNativeDateModule, MatButtonModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './housekeeping.component.html',
  styleUrl: './housekeeping.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HousekeepingComponent implements OnInit {
  private readonly service = inject(HousekeepingService);
  private readonly rooms = inject(RoomService);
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
  readonly trackRow = trackRow;
  readonly types: TaskType[] = ['CLEANING', 'MAINTENANCE', 'INSPECTION'];
  readonly statuses: TaskStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
  filterStatus: TaskStatus | '' = '';
  filterType: TaskType | '' = '';
  tasks: HousekeepingTask[] = [];
  roomOptions: Option[] = [];
  tenantOptions: Option[] = [];
  form: HousekeepingTask | null = null;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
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
    this.tenants.getTenants(0, 200).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => {
      this.tenantOptions = (res?.data?.records ?? []).map((t: any) => ({ id: t.id, label: t.fullName }));
      this.cdr.markForCheck();
    });
  }

  load(): void {
    this.isLoading = true;
    this.service.list({ status: this.filterStatus, type: this.filterType }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.tasks = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.tasks = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  add(): void { this.form = blank(); this.open(); }

  edit(t: HousekeepingTask): void {
    this.form = { ...t, roomId: t.roomId ?? '', tenantId: t.tenantId ?? '', assignedTo: t.assignedTo ?? '', dueDate: t.dueDate ?? '', notes: t.notes ?? '' };
    this.open();
  }

  cancel(): void { this.closeForm(); }

  closeForm(): void { this.ref?.close(); this.form = null; this.cdr.markForCheck(); }

  private open(): void {
    this.ref = this.dialog.open(this.formDialog, SIDE_PANEL_CONFIG);
    // backdrop/Esc close also clears the form state
    this.ref.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => { this.form = null; this.cdr.markForCheck(); });
  }

  get canSave(): boolean { return !!this.form?.title?.trim() && !this.isSaving; }

  save(): void {
    if (!this.form || !this.canSave) return;
    const f = this.form;
    this.isSaving = true;
    this.service.save({ ...f, damageCharge: f.damageCharge === null || f.damageCharge === ('' as any) ? null : Number(f.damageCharge) })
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
