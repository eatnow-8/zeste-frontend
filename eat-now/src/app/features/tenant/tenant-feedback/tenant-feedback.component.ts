import { HumanizePipe } from '../../../shared/pipes/humanize.pipe';
import { tenantBack } from '../tenant-back';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSnackBar } from '@angular/material/snack-bar';
import { FeedbackEntry, FeedbackKind, FeedbackService } from '../../../shared/services/feedback.service';
import { trackRow } from '../../../common-library/utils/track-by';

/** Resident portal: rate the hostel and refer a friend. */
@Component({
  selector: 'app-tenant-feedback',
  standalone: true,
  imports: [HumanizePipe, CommonModule, FormsModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  templateUrl: './tenant-feedback.component.html',
  styleUrl: '../tenant-self.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantFeedbackComponent implements OnInit {
  private readonly location = inject(Location);
  private readonly service = inject(FeedbackService);
  private readonly snack = inject(MatSnackBar);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  readonly trackRow = trackRow;
  readonly stars = [1, 2, 3, 4, 5];
  rows: FeedbackEntry[] = [];
  kind: FeedbackKind = 'FEEDBACK';
  rating = 0;
  comment = '';
  referredName = '';
  referredPhone = '';
  isLoading = false;
  isSaving = false;

  /** Same rule as the server: one rating every 30 days (the server enforces it; this only saves a failed tap). */
  private static readonly GAP_DAYS = 30;

  ngOnInit(): void { this.load(); }

  /** When the resident may rate again, or null if they can rate now. */
  get nextRatingOn(): Date | null {
    const last = this.rows.find(r => r.kind === 'FEEDBACK' && r.createdAt);
    if (!last?.createdAt) return null;
    const next = new Date(last.createdAt);
    next.setDate(next.getDate() + TenantFeedbackComponent.GAP_DAYS);
    return next > new Date() ? next : null;
  }

  onBack(): void { tenantBack(this.router, this.location); }

  get canSave(): boolean {
    if (this.isSaving) return false;
    return this.kind === 'FEEDBACK' ? this.rating > 0 && !this.nextRatingOn : !!this.referredName.trim();
  }

  load(): void {
    this.isLoading = true;
    this.service.myList().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.rows = res.data ?? []; this.isLoading = false; this.cdr.markForCheck(); },
      error: () => { this.rows = []; this.isLoading = false; this.cdr.markForCheck(); }
    });
  }

  save(): void {
    if (!this.canSave) return;
    this.isSaving = true;
    const entry: Partial<FeedbackEntry> = this.kind === 'FEEDBACK'
      ? { kind: 'FEEDBACK', rating: this.rating, comment: this.comment }
      : { kind: 'REFERRAL', referredName: this.referredName, referredPhone: this.referredPhone };
    this.service.mySave(entry).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res.success) {
          this.snack.open('Thank you!', undefined, { duration: 3000 });
          this.rating = 0; this.comment = ''; this.referredName = ''; this.referredPhone = '';
          this.load();
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); }
    });
  }
}
