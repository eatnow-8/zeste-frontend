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
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { ConfirmService } from '../../shared/services/confirm.service';
import { SIDE_PANEL_CONFIG } from '../../shared/utils/form-panel';
import { MeterDialogComponent } from './meter-dialog.component';
import { SplitDialogComponent, SplitResult } from './split-dialog.component';
import { SendBillsDialogComponent } from './send-bills-dialog.component';
import { Meter, MeterEntry, MeterRow, MeterSheet, RoomBill, SplitMode, UtilityService, UtilityType } from '../../shared/services/utility.service';
import { trackRow } from '../../common-library/utils/track-by';
import { filterRows } from '../../common-library/utils/search';

/** A meter's row plus what the user typed; `dirty` rows are the ones sent on save. */
interface SheetRow extends MeterRow {
  firstPrevious: number | null;
  /** The meter was replaced: the previous reading is the new meter's starting reading. */
  reset: boolean;
  /** CUSTOM only: what the owner typed for each person. */
  shares: Record<string, number>;
  dirty: boolean;
}

/**
 * Electricity and water. Meters tab: which rooms each meter serves (one room, or a flat / floor sharing it).
 * Readings tab: type each meter's monthly reading; the bill is split equally among the residents of its rooms.
 */
@Component({
  selector: 'app-utility-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonToggleModule, MatCardModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule, MatSelectModule],
  templateUrl: './utility-billing.component.html',
  styleUrl: './utility-billing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UtilityBillingComponent implements OnInit {
  private readonly service = inject(UtilityService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  tab: 'readings' | 'meters' = 'readings';
  month = new Date().toISOString().slice(0, 7);
  type: UtilityType = 'ELECTRICITY';
  /** The last 12 months, newest first. */
  readonly monthOptions = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) };
  });
  search = '';
  get shownRows(): SheetRow[] { return filterRows(this.rows, this.search); }
  get shownMeters(): Meter[] { return filterRows(this.meters, this.search); }
  get shownBills(): RoomBill[] { return filterRows(this.bills, this.search); }
  rows: SheetRow[] = [];
  unmetered: MeterSheet['unmetered'] = [];
  meters: Meter[] = [];
  bills: RoomBill[] = [];
  /** True when the server could not be reached or has no meter service yet (say so instead of claiming there is nothing). */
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

  get typeLabel(): string { return { ELECTRICITY: 'electricity', WATER: 'water', COMBINED: 'electricity and water' }[this.type]; }

  setTab(tab: 'readings' | 'meters'): void { this.tab = tab; this.load(); }

  load(): void {
    this.isLoading = true;
    this.loadFailed = false;
    if (this.tab === 'meters') {
      this.service.meters(this.type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.meters = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
        error: () => { this.meters = []; this.loadFailed = true; this.isLoading = false; this.cdr.markForCheck(); }
      });
      return;
    }
    this.service.bills(this.month, this.type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.bills = res.data ?? []; this.cdr.markForCheck(); },
      error: () => { this.bills = []; this.cdr.markForCheck(); }
    });
    this.service.sheet(this.month, this.type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = (res.data?.rows ?? []).map(r => ({ ...r, firstPrevious: r.previousReading, reset: false, dirty: false,
          shares: r.splitMode === 'CUSTOM' ? Object.fromEntries(r.members.filter(m => m.share !== null).map(m => [m.id, m.share as number])) : {} }));
        this.unmetered = res.data?.unmetered ?? [];
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.rows = []; this.unmetered = []; this.loadFailed = true; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  openMeter(meter: Meter | null = null): void {
    this.dialog.open(MeterDialogComponent, { ...SIDE_PANEL_CONFIG, data: { type: this.type, meter, meters: this.meters } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(saved => { if (saved) this.load(); });
  }

  removeMeter(meter: Meter): void {
    this.confirm.confirmDelete(`the meter "${meter.name}"`).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(yes => {
      if (!yes) return;
      this.service.deleteMeter(meter.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(res => { if (res?.success) this.load(); });
    });
  }

  /** One meter per room for every room that is not on a meter yet. */
  generate(): void {
    this.isSaving = true;
    this.service.generateMeters(this.type).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res?.success) { this.snack.open(res.message || 'Meters created', undefined, { duration: 3000 }); this.load(); }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }

  /** Opens the send popup for the given bills (all of this month's by default). */
  sendBills(bills: RoomBill[] = this.bills): void {
    this.dialog.open(SendBillsDialogComponent, { width: '480px', data: { month: this.month, type: this.type, bills } })
      .afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sent => { if (sent) this.load(); });
  }

  splitLabel(row: SheetRow): string {
    return row.splitMode === 'DAYS' ? 'By days stayed' : row.splitMode === 'CUSTOM' ? 'Custom amounts' : 'Equal split';
  }

  /** Choose equal, by days or custom amounts for this meter's bill. */
  openSplit(row: SheetRow): void {
    this.dialog.open<SplitDialogComponent, unknown, SplitResult>(SplitDialogComponent, {
      width: '520px', data: { name: row.name, amount: row.amount, mode: row.splitMode, members: row.members, shares: row.shares }
    }).afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(r => {
      if (!r) return;
      row.splitMode = r.mode as SplitMode;
      row.shares = r.shares;
      row.dirty = true;
      this.cdr.markForCheck();
    });
  }

  /** CUSTOM amounts that no longer add up to the bill (the readings changed after they were typed). */
  private splitStale(row: SheetRow): boolean {
    if (row.splitMode !== 'CUSTOM' || row.amount === null) return false;
    const sum = row.members.filter(m => m.active).reduce((n, m) => n + (row.shares[m.id] ?? 0), 0);
    return Math.round(sum * 100) !== Math.round(row.amount * 100);
  }

  /** The meter was swapped: its new starting reading replaces the previous one. */
  markReplaced(row: SheetRow): void {
    row.reset = true;
    row.previousReading = null;
    this.edit(row);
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
    if (row.previousReading === null || row.previousReading === undefined) return row.reset ? 'Enter the new meter\'s starting reading' : 'Enter the previous reading';
    if (Number(row.currentReading) < Number(row.previousReading)) return row.reset ? 'Below the starting reading' : 'Below the previous reading';
    if (row.ratePerUnit === null || row.ratePerUnit === undefined || Number(row.ratePerUnit) < 0) return 'Enter the rate';
    if (this.splitStale(row)) return 'Custom amounts do not add up to the bill: set the split again';
    return '';
  }

  get dirtyRows(): SheetRow[] { return this.rows.filter(r => r.dirty); }
  get canSave(): boolean { return this.dirtyRows.length > 0 && this.dirtyRows.every(r => !this.rowError(r)) && !this.isSaving; }

  save(): void {
    const entries: MeterEntry[] = this.dirtyRows.map(r => ({
      meterId: r.meterId,
      // The server only trusts this for a meter's very first reading, or after a replacement.
      previousReading: r.firstPrevious === null || r.reset ? Number(r.previousReading) : undefined,
      currentReading: Number(r.currentReading),
      ratePerUnit: Number(r.ratePerUnit),
      splitMode: r.splitMode,
      ...(r.splitMode === 'CUSTOM' ? { shares: r.shares } : {}),
      ...(r.reset ? { meterReset: true } : {})
    }));
    this.isSaving = true;
    this.service.save(this.month, this.type, entries).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          const skipped = (res.data ?? []).reduce((n, r) => n + r.skipped, 0);
          this.snack.open(skipped
            ? `Saved. ${skipped} resident${skipped > 1 ? 's' : ''} had already paid, so their bill was not changed.`
            : 'Saved. Residents see their bill once you send it', undefined, { duration: 4000 });
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
