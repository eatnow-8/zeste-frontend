import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { InventoryBatch } from '../services/inventory.models';
import { BatchExpiryInfo, batchExpiryInfo } from './batch-expiry';

export interface BatchDetailsData {
  id: string;
  /** List row shown while the inquiry call is in flight. */
  preview?: InventoryBatch;
}

/** Side sheet: one batch, loaded fresh with inventory-batch/inquiry. */
@Component({
  selector: 'app-inventory-batch-details',
  standalone: true,
  imports: [CommonModule, MatDialogModule],
  templateUrl: './inventory-batch-details.component.html',
  styleUrl: './inventory-batch-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryBatchDetailsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  isLoading = true;
  loadFailed = false;
  batch: InventoryBatch | null = null;
  expiry: BatchExpiryInfo = batchExpiryInfo(null);

  constructor(
    public dialogRef: MatDialogRef<InventoryBatchDetailsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: BatchDetailsData,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    if (data?.preview) this.setBatch(data.preview);
  }

  ngOnInit(): void {
    if (!this.data?.id) {
      this.isLoading = false;
      this.loadFailed = true;
      return;
    }
    this.inventoryService.inquiryBatch(this.data.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          if (res?.success && res.responseObject) {
            this.setBatch(res.responseObject);
          } else {
            if (res?.message) this.apiService.openSnackBar(res.message, 'ERROR');
            this.loadFailed = true;
          }
          this.isLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadFailed = true;
          this.isLoading = false;
          this.cdr.markForCheck();
        }
      });
  }

  private setBatch(batch: InventoryBatch): void {
    this.batch = batch;
    this.expiry = batchExpiryInfo(batch.expiryDate);
  }

  get consumedQty(): number {
    if (!this.batch) return 0;
    return Math.max(0, (this.batch.receivedQty || 0) - (this.batch.availableQty || 0) - (this.batch.reservedQty || 0));
  }

  sourceLabel(source?: string): string {
    if (!source) return '-';
    return source.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  }

  onClose(): void { this.dialogRef.close(); }
}
