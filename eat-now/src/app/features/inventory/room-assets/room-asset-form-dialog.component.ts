import { parseIsoDate, toIsoDateString } from '../../../common-library/utils/date-input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { of, switchMap } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { RoomAssetService } from '../services/room-asset.service';
import {
  ROOM_ASSET_CONDITION_OPTIONS,
  assetPlacement,
  RoomAsset,
  RoomAssetResponse,
  RoomAssetSaveRequest,
} from '../services/room-asset.models';
import { BedOption, RoomOption, loadBedOptions, loadRoomOptions } from './room-asset-lookups';

export interface RoomAssetFormDialogData {
  asset: RoomAsset | null;
}

@Component({
  selector: 'app-room-asset-form-dialog',
  standalone: true,
  imports: [MatIconModule, CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatDatepickerModule],
  templateUrl: './room-asset-form-dialog.component.html',
  styleUrls: ['./room-asset-dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomAssetFormDialogComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  readonly isEditMode: boolean;
  isSaving = false;
  readonly today = new Date();
  isLoadingDetails = false;
  rooms: RoomOption[] = [];
  beds: BedOption[] = [];
  readonly conditionOptions = ROOM_ASSET_CONDITION_OPTIONS;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    category: ['', [Validators.required, Validators.maxLength(100)]],
    assetTag: ['', [Validators.maxLength(50)]],
    serialNumber: ['', [Validators.maxLength(100)]],
    roomId: [''],
    bedId: [''],
    location: ['', [Validators.maxLength(200)]],
    condition: ['NEW'],
    purchaseDate: [null as Date | null],
    purchaseCost: [null as number | null, [Validators.min(0)]],
    warrantyUntil: [null as Date | null],
    notes: ['', [Validators.maxLength(5000)]],
  });

  constructor(
    public dialogRef: MatDialogRef<RoomAssetFormDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: RoomAssetFormDialogData,
    private assetService: RoomAssetService,
    private roomService: RoomService,
    private bedsService: BedsService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    this.isEditMode = !!data?.asset?.id;
    if (data?.asset) this.patch(data.asset);
  }

  ngOnInit(): void {
    if (this.isEditMode) {
      // Placement is changed through Assign, not through edit.
      this.form.controls.roomId.disable();
      this.form.controls.bedId.disable();
      this.form.controls.assetTag.disable();
      this.loadDetails();
    } else {
      loadRoomOptions(this.roomService).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: rooms => { this.rooms = rooms; this.cdr.markForCheck(); },
        error: () => this.cdr.markForCheck(),
      });
      this.form.controls.bedId.disable();
      this.form.controls.roomId.valueChanges.pipe(
        switchMap(roomId => {
          this.form.controls.bedId.setValue('');
          if (roomId) this.form.controls.bedId.enable(); else this.form.controls.bedId.disable();
          this.beds = [];
          return roomId ? loadBedOptions(this.bedsService, roomId) : of([] as BedOption[]);
        }),
        takeUntilDestroyed(this.destroyRef),
      ).subscribe({
        next: beds => { this.beds = beds; this.cdr.markForCheck(); },
        error: () => this.cdr.markForCheck(),
      });
    }
  }

  /** Spec: load the record first with inquiry so the form starts with current values. */
  private loadDetails(): void {
    const id = this.data.asset?.id;
    if (!id) return;
    this.isLoadingDetails = true;
    this.assetService.inquiry({ id }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res: RoomAssetResponse) => {
        if (res?.success && res.responseObject) {
          this.patch(res.responseObject);
        } else if (res && !res.success) {
          this.apiService.openSnackBar(res.message || 'Could not load the asset.', 'ERROR');
        }
        this.isLoadingDetails = false;
        this.cdr.markForCheck();
      },
      error: () => { this.isLoadingDetails = false; this.cdr.markForCheck(); },
    });
  }

  private patch(a: RoomAsset): void {
    this.form.patchValue({
      name: a.name || '',
      category: a.category || '',
      assetTag: a.assetTag || '',
      serialNumber: a.serialNumber || '',
      roomId: a.roomId || '',
      bedId: a.bedId || '',
      location: a.location || '',
      condition: a.condition || 'NEW',
      purchaseDate: parseIsoDate(a.purchaseDate),
      purchaseCost: a.purchaseCost ?? null,
      warrantyUntil: parseIsoDate(a.warrantyUntil),
      notes: a.notes || '',
    }, { emitEvent: false });
  }

  get placementLabel(): string {
    return this.data.asset ? assetPlacement(this.data.asset) : '';
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSave(): void {
    if (this.isSaving || this.isLoadingDetails) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const clean = (s: string) => s.trim() || undefined;
    const payload: RoomAssetSaveRequest = {
      name: v.name.trim(),
      category: v.category.trim(),
      serialNumber: clean(v.serialNumber),
      location: clean(v.location),
      condition: v.condition || undefined,
      purchaseDate: toIsoDateString(v.purchaseDate) || undefined,
      purchaseCost: v.purchaseCost ?? undefined,
      warrantyUntil: toIsoDateString(v.warrantyUntil) || undefined,
      notes: clean(v.notes),
    };
    if (!this.isEditMode) {
      payload.assetTag = clean(v.assetTag);
      payload.roomId = v.roomId || undefined;
      payload.bedId = v.bedId || undefined;
      payload.roomNumber = this.rooms.find(r => r.id === v.roomId)?.roomNumber;
      payload.bedNumber = this.beds.find(b => b.id === v.bedId)?.bedNumber;
    }

    this.isSaving = true;
    const id = this.data.asset?.id;
    const obs = this.isEditMode && id
      ? this.assetService.update({ ...payload, id })
      : this.assetService.create(payload);

    obs.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res?.success) {
          this.apiService.openSnackBar(this.isEditMode ? 'Asset updated.' : 'Asset added.', 'SUCCESS');
          this.dialogRef.close(true);
        } else if (res?.statusCode === 409 && this.isEditMode) {
          this.apiService.openSnackBar('This asset was changed by someone else. The latest values have been reloaded.', 'WARN');
          this.loadDetails();
        } else if (res) {
          this.apiService.openSnackBar(res.message || 'Could not save the asset.', 'ERROR');
        }
        this.cdr.markForCheck();
      },
      error: () => { this.isSaving = false; this.cdr.markForCheck(); },
    });
  }

  trackById(_: number, o: { id: string }): string {
    return o.id;
  }

  trackByValue(_: number, o: { value: string }): string {
    return o.value;
  }
}
