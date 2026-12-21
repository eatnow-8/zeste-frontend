import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ClientOnboardingService } from '../outlet-onboarding/services/client-onboarding.service';
import { ClientOnboardingResponseData } from '../outlet-onboarding/models/onboarding.models';

/** id: the client_onboarding record id (what /onboarding/get reads). Used by Branches and Outlets. */
export interface BranchViewDialogData { id: string; color: string; }

/** Read-only branch details. The list row has the basics; the full record (address, owner, photos) is loaded by id. */
@Component({
  selector: 'app-branch-view-dialog',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './branch-view-dialog.component.html',
  styleUrls: ['./branch-view-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BranchViewDialogComponent {
  private readonly onboarding = inject(ClientOnboardingService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  detail: ClientOnboardingResponseData | null = null;
  loading = false;
  failed = false;

  constructor(
    private ref: MatDialogRef<BranchViewDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: BranchViewDialogData
  ) {
    const id = data.id;
    if (!id) { this.failed = true; }
    else {
      this.loading = true;
      this.onboarding.inquiryOnboarding({ id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: res => { this.loading = false; this.detail = res.success ? ((res.data as ClientOnboardingResponseData) ?? null) : null; this.failed = !this.detail; this.cdr.markForCheck(); },
        error: () => { this.loading = false; this.failed = true; this.cdr.markForCheck(); }
      });
    }
  }

  get address(): string {
    const d = this.detail;
    return [d?.addressLine1, d?.addressLine2, d?.city, d?.state, d?.pincode].filter(Boolean).join(', ') || '—';
  }

  close(): void { this.ref.close(); }
}
