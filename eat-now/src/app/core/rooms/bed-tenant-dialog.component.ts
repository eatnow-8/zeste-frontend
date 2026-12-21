import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Tenant } from '../../common-library/model';
import { TenantService } from '../../shared/services/tenant.service';

export interface BedTenantDialogData { bedId: string; bedNumber: string; roomNumber: string; }

/** Read-only: who lives in this bed, with only the details an owner needs at a glance. */
@Component({
  selector: 'app-bed-tenant-dialog',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './bed-tenant-dialog.component.html',
  styleUrls: ['../branches-management/branch-view-dialog.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BedTenantDialogComponent {
  private readonly tenants = inject(TenantService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  tenant: Tenant | null = null;
  loading = true;
  failed = false;

  constructor(private ref: MatDialogRef<BedTenantDialogComponent>, @Inject(MAT_DIALOG_DATA) public data: BedTenantDialogData) {
    this.tenants.searchTenants({ bedId: data.bedId }, 0, 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.loading = false; this.tenant = (res.data as any)?.records?.[0] ?? null; this.cdr.markForCheck(); },
      error: () => { this.loading = false; this.failed = true; this.cdr.markForCheck(); }
    });
  }

  close(): void { this.ref.close(); }
}
