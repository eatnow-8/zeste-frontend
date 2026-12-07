import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ApiService } from '../../../common-library/services/api.service';
import { InventoryManagementService } from '../services/inventory-management.service';
import { VendorMapping } from '../services/inventory.models';

export interface VendorMappingDetailsData {
  id: string;
  /** List row shown while the inquiry call is in flight. */
  preview?: VendorMapping;
}

/** Side sheet: one vendor item mapping, loaded fresh with vendor-mapping/inquiry. */
@Component({
  selector: 'app-inventory-vendor-mapping-details',
  standalone: true,
  imports: [CommonModule, MatDialogModule],
  templateUrl: './inventory-vendor-mapping-details.component.html',
  styleUrl: './inventory-vendor-mapping-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class InventoryVendorMappingDetailsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);

  isLoading = true;
  loadFailed = false;
  mapping: VendorMapping | null = null;

  constructor(
    public dialogRef: MatDialogRef<InventoryVendorMappingDetailsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: VendorMappingDetailsData,
    private inventoryService: InventoryManagementService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef
  ) {
    this.mapping = data?.preview ?? null;
  }

  ngOnInit(): void {
    if (!this.data?.id) {
      this.isLoading = false;
      this.loadFailed = true;
      return;
    }
    this.inventoryService.inquiryVendorMapping(this.data.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          if (res?.success && res.responseObject) {
            this.mapping = res.responseObject;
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

  onClose(): void { this.dialogRef.close(); }
}
