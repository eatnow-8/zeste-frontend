import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { RoomService } from '../../shared/services/room.service';
import { SendBillsDialogComponent } from './send-bills-dialog.component';
import { MeterEntry, MeterRow, RoomBill, UtilityService, UtilityType } from '../../shared/services/utility.service';
import { trackRow } from '../../common-library/utils/track-by';

/** A room's row plus what the user typed; `dirty` rows are the ones sent on save. */
interface SheetRow extends MeterRow {
  firstPrevious: number | null;
  dirty: boolean;
}

/** Monthly meter sheet: type each room's reading, the bill is split equally among its residents. */
@Component({
  selector: 'app-utility-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './utility-billing.component.html',
  styleUrl: './utility-billing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UtilityBillingComponent implements OnInit {
  private readonly service = inject(UtilityService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly roomService = inject(RoomService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  month = new Date().toISOString().slice(0, 7);
  type: UtilityType = 'ELECTRICITY';
  /** The last 12 months, newest first. */
  readonly monthOptions = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  });
  rows: SheetRow[] = [];
  bills: RoomBill[] = [];
  /** True when the sheet could not be loaded (say so instead of claiming there are no rooms). */
  loadFailed = false;
  isLoading = false;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Electricity & water', url: '/core/utility-billing' }
    ]);
    this.load();
  }

  load(): void {
    if (!this.month) return;
    this.isLoading = true;
    this.loadFailed = false;
    this.service.bills(this.month, this.type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.bills = res.data ?? []; this.cdr.markForCheck(); },
      error: () => { this.bills = []; this.cdr.markForCheck(); }
    });
    this.service.sheet(this.month, this.type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = (res.data ?? []).map(r => ({ ...r, firstPrevious: r.previousReading, dirty: false }));
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => this.loadRoomsOnly()
    });
  }

  /** The meter sheet is not available (server not updated): still list the rooms from the existing rooms API. */
  private loadRoomsOnly(): void {
    this.roomService.getRooms(0, 500).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = (res?.data?.records ?? []).map((r: { id: string; roomNumber: string; floorName?: string }) => ({
          roomId: r.id, roomNumber: r.roomNumber, floorName: r.floorName ?? null, residents: 0, saved: false,
          previousReading: null, currentReading: null, ratePerUnit: null, unitsUsed: null, amount: null, skipped: 0,
          firstPrevious: null, dirty: false }));
        this.loadFailed = true; // keeps the "server not updated" notice up; saving will not work until it is
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.rows = []; this.loadFailed = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /** Opens the send popup for the given bills (all of this month's by default). */
  sendBills(bills: RoomBill[] = this.bills): void {
    this.dialog.open(SendBillsDialogComponent, { width: '480px', data: { month: this.month, type: this.type, bills } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sent => { if (sent) this.load(); });
  }

  /** Recalculates the row's units and amount as the user types. */
  edit(row: SheetRow): void {
    row.dirty = true;
    const cur = Number(row.currentReading), prev = Number(row.previousReading), rate = Number(row.ratePerUnit);
    const ok = row.currentReading !== null && row.previousReading !== null && cur >= prev && rate >= 0;
    row.unitsUsed = ok ? Math.round((cur - prev) * 1000) / 1000 : null;
    row.amount = ok && row.ratePerUnit !== null ? Math.round(row.unitsUsed! * rate * 100) / 100 : null;
    this.cdr.markForCheck();
  }

  rowError(row: SheetRow): string {
    if (!row.dirty) return '';
    if (row.currentReading === null || row.currentReading === undefined) return 'Enter the current reading';
    if (row.previousReading === null || row.previousReading === undefined) return 'Enter the previous reading';
    if (Number(row.currentReading) < Number(row.previousReading)) return 'Below the previous reading';
    if (row.ratePerUnit === null || row.ratePerUnit === undefined || Number(row.ratePerUnit) < 0) return 'Enter the rate';
    return '';
  }

  get dirtyRows(): SheetRow[] { return this.rows.filter(r => r.dirty); }
  get canSave(): boolean { return this.dirtyRows.length > 0 && this.dirtyRows.every(r => !this.rowError(r)) && !this.isSaving; }

  save(): void {
    const entries: MeterEntry[] = this.dirtyRows.map(r => ({
      roomId: r.roomId,
      // The previous reading is only trusted by the server for a room's very first reading.
      previousReading: r.firstPrevious === null ? Number(r.previousReading) : undefined,
      currentReading: Number(r.currentReading),
      ratePerUnit: Number(r.ratePerUnit)
    }));
    this.isSaving = true;
    this.service.save(this.month, this.type, entries).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          const skipped = (res.data ?? []).reduce((n, r) => n + r.skipped, 0);
          this.snack.open(skipped
            ? `Saved. ${skipped} resident${skipped > 1 ? 's' : ''} had no bill for this month yet, so were not charged.`
            : 'Saved and added to resident bills', undefined, { duration: 4000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
