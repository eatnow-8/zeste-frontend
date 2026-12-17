import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FeatureService } from '../../shared/services/feature.service';
import { BreadcrumbService } from '../../shared/services/breadcrumb.service';
import { trackRow } from '../../common-library/utils/track-by';

interface FeatureRow { key: string; name: string; help: string; on: boolean; }

/** One line each on what the module does, so an owner can decide without trying it. */
const HELP: Record<string, string> = {
  UTILITY_BILLING: 'Enter meter readings and add electricity or water charges to resident bills.',
  AGREEMENTS: 'Create rent agreements and collect the resident’s e-sign.',
  VISITORS: 'Log visitors at the gate and let residents pre-approve guests.',
  MESS_ATTENDANCE: 'Residents opt in or out of meals; staff mark who ate.',
  ENQUIRIES: 'Track leads, site visits and a waitlist for full rooms.',
  HOUSEKEEPING: 'Assign cleaning and maintenance tasks, inspections and damage charges.',
  STAFF_ATTENDANCE: 'Mark staff attendance and prepare monthly payroll.',
  GST_INVOICES: 'Issue GST invoices for rent.',
  FEEDBACK: 'Collect resident ratings and run a referral programme.',
  REMINDERS: 'Send dues reminders on a schedule, and offer auto-debit.',
  ROOM_RULES: 'Match residents to rooms by gender and room type.'
};

/** Owner screen: switch optional modules on or off for this hostel. Everything starts off. */
@Component({
  selector: 'app-hostel-features',
  standalone: true,
  imports: [CommonModule, MatSlideToggleModule],
  templateUrl: './hostel-features.component.html',
  styleUrl: './hostel-features.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HostelFeaturesComponent implements OnInit {
  private readonly features = inject(FeatureService);
  private readonly breadcrumbs = inject(BreadcrumbService);
  private readonly snack = inject(MatSnackBar);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  rows: FeatureRow[] = [];
  isLoading = true;
  isSaving = false;

  ngOnInit(): void {
    this.breadcrumbs.setBreadcrumbs([
      { label: 'Home', url: '/core/dashboard' },
      { label: 'Hostel features', url: '/core/hostel-features' }
    ]);
    this.features.load().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.rows = Object.entries(res.data?.available ?? {}).map(([key, name]) =>
          ({ key, name, help: HELP[key] ?? '', on: (res.data.enabled ?? []).includes(key) }));
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  /** Saves on each switch so the menu follows at once; the switch goes back if the save fails. */
  toggle(row: FeatureRow, on: boolean): void {
    const next = this.rows.map(r => r.key === row.key ? on : r.on);
    const keys = this.rows.filter((r, i) => next[i]).map(r => r.key);
    this.isSaving = true;
    this.features.save(keys).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          row.on = on;
          this.snack.open(`${row.name} ${on ? 'switched on' : 'switched off'}`, undefined, { duration: 2500 });
        }
        this.rows = [...this.rows]; // success:false already got the interceptor's message; re-render resets the switch
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.rows = [...this.rows]; this.cdr.markForCheck(); }
    });
  }
}
