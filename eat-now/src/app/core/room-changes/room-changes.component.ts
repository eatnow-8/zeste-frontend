import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, TemplateRef, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { RoomChange, RoomChangeService, RoomChangeStatus } from '../../shared/services/room-change.service';
import { RoomChangeApproveDialogComponent } from './approve-dialog.component';
import { RoomChangeRejectDialogComponent } from './reject-dialog.component';
import { EnCommonTableComponent, TableColumn } from '../../shared/en-common-table/en-common-table.component';
import { filterRows } from '../../common-library/utils/search';

/** Staff: review tenant requests to move rooms. */
@Component({
  selector: 'app-room-changes',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatSelectModule, MatIconModule, EnCommonTableComponent],
  templateUrl: './room-changes.component.html',
  styleUrl: './room-changes.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RoomChangesComponent implements OnInit {
  private readonly service = inject(RoomChangeService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly dialog = inject(MatDialog);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly statuses: RoomChangeStatus[] = ['PENDING', 'SCHEDULED', 'APPROVED', 'REJECTED', 'CANCELLED', 'FAILED'];
  rows: RoomChange[] = [];
  statusFilter: RoomChangeStatus | '' = 'PENDING';
  isLoading = false;
  currentPage = 1;
  pageSize = 10;
  columns: TableColumn[] = [];

  @ViewChild('tenantTpl', { static: true }) tenantTpl!: TemplateRef<unknown>;
  @ViewChild('actionsTpl', { static: true }) actionsTpl!: TemplateRef<unknown>;

  search = '';
  get filtered() { return filterRows(this.rows, this.search); }
  get pagedRows(): RoomChange[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filtered.slice(start, start + this.pageSize);
  }

  goToPage(page: number): void { this.currentPage = page; this.cdr.markForCheck(); }
  onPageSizeChange(size: number): void { this.pageSize = size; this.currentPage = 1; this.cdr.markForCheck(); }
  onStatusChange(): void { this.currentPage = 1; this.load(); }

  ngOnInit(): void {
    const statusClassMap = {
      Pending: 'status-pending', Scheduled: 'status-pending', Approved: 'status-active', Rejected: 'status-inactive',
      Cancelled: 'status-inactive', Failed: 'status-inactive'
    };
    const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
    this.columns = [
      { key: 'tenantName', header: 'Tenant', type: 'template', cellTemplate: this.tenantTpl },
      { key: 'room', header: 'Room', valueGetter: (r: RoomChange) => `${r.fromRoomNumber} (${r.fromRoomTypeName}) → ${r.toRoomNumber} (${r.toRoomTypeName})` },
      { key: 'rent', header: 'Rent (₹)', valueGetter: (r: RoomChange) => `${r.oldRent} → ${r.newRent}` },
      { key: 'createdAt', header: 'Requested on', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'preferredDate', header: 'Move date', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'rentEffectiveFrom', header: 'Rent from', type: 'date', dateFormat: 'dd MMM yyyy' },
      { key: 'status', header: 'Status', type: 'status', statusClassMap, valueGetter: (r: RoomChange) => title(r.status) },
      { key: 'actions', header: 'Actions', type: 'template', cellTemplate: this.actionsTpl, cssClass: 'text-center', headerClass: 'text-center' }
    ];
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Room changes', url: '/core/room-changes' }
    ]);
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.service.list(this.statusFilter).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.currentPage = 1; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  approve(r: RoomChange): void {
    this.dialog.open(RoomChangeApproveDialogComponent, { width: '460px', maxWidth: '95vw', data: r })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(done => { if (done) this.load(); });
  }

  reject(r: RoomChange): void {
    this.dialog.open(RoomChangeRejectDialogComponent, { width: '440px', maxWidth: '95vw', data: r })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(done => { if (done) this.load(); });
  }
}
