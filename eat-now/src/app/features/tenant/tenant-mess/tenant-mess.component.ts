import { tenantBack } from '../tenant-back';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MessAttendanceService, MyMeal } from '../../../shared/services/mess-attendance.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** Resident portal: skip a meal in the next 7 days (opt out) or opt back in. */
@Component({
  selector: 'app-tenant-mess',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tenant-mess.component.html',
  styleUrl: '../tenant-self.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantMessComponent implements OnInit {
  private readonly location = inject(Location);
  private readonly service = inject(MessAttendanceService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  rows: MyMeal[] = [];
  isLoading = false;
  busy = '';

  ngOnInit(): void { this.load(); }

  onBack(): void { tenantBack(this.router, this.location); }

  load(): void {
    this.isLoading = true;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /** Flip a meal: eating -> opted out, opted out -> eating. ATE/SKIPPED are locked by the hostel. */
  toggle(row: MyMeal): void {
    this.busy = row.date + row.meal;
    this.service.mySave(row.date, row.meal, row.status !== 'OPTED_OUT').pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.busy = '';
        if (res.success) { this.load(); } else { this.cdr.markForCheck(); }
      },
      error: () => { this.busy = ''; this.cdr.markForCheck(); }
    });
  }
}
