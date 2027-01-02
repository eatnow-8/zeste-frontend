import { MatRadioModule } from '@angular/material/radio';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, Inject, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { Observable, filter, of, switchMap } from 'rxjs';
import { ApiService } from '../../../common-library/services/api.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';
import { RoomAssetService } from '../services/room-asset.service';
import {
  ROOM_ASSET_CONDITION_OPTIONS,
  assetPlacement,
  RoomAsset,
  RoomAssetMaintenanceAction,
  RoomAssetResponse,
  isAssetUnderRepair,
} from '../services/room-asset.models';
import { BedOption, RoomOption, loadBedOptions, loadRoomOptions } from './room-asset-lookups';

export type RoomAssetAction = 'assign' | 'maintenance' | 'dispose';

export interface RoomAssetActionDialogData {
  asset: RoomAsset;
  action: RoomAssetAction;
}

@Component({
  selector: 'app-room-asset-action-dialog',
  standalone: true,
  imports: [MatIconModule, CommonModule, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatRadioModule],
  templateUrl: './room-asset-action-dialog.component.html',
  styleUrls: ['./room-asset-dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomAssetActionDialogComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);

  readonly action: RoomAssetAction;
  readonly asset: RoomAsset;
  readonly underRepair: boolean;
  readonly conditionOptions = ROOM_ASSET_CONDITION_OPTIONS;
  readonly maintenanceActions: { value: RoomAssetMaintenanceAction; label: string }[];

  isSaving = false;
  rooms: RoomOption[] = [];
  beds: BedOption[] = [];

  readonly assignForm = this.fb.nonNullable.group({
    target: ['ROOM' as 'ROOM' | 'STORE'],
    roomId: ['', Validators.required],
    bedId: [''],
    location: ['', Validators.maxLength(200)],
  });

  readonly maintenanceForm = this.fb.nonNullable.group({
    action: ['' as RoomAssetMaintenanceAction | '', Validators.required],
    condition: [''],
    cost: [null as number | null, Validators.min(0)],
    complaintId: ['', Validators.pattern(/^\s*(CMP-\d{1,20}|[0-9a-f]{24})\s*$/i)],
    note: ['', Validators.maxLength(5000)],
  });

  readonly disposeForm = this.fb.nonNullable.group({
    reason: ['', [Validators.required, Validators.maxLength(5000)]],
  });

  constructor(
    public dialogRef: MatDialogRef<RoomAssetActionDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) data: RoomAssetActionDialogData,
    private assetService: RoomAssetService,
    private roomService: RoomService,
    private bedsService: BedsService,
    private confirmService: ConfirmService,
    private apiService: ApiService,
    private cdr: ChangeDetectorRef,
  ) {
    this.action = data.action;
    this.asset = data.asset;
    this.underRepair = isAssetUnderRepair(data.asset);
    // Repair can only start when not already under repair, and only finish while under repair.
    this.maintenanceActions = this.underRepair
      ? [
          { value: 'REPAIRED', label: 'Repaired (back from repair)' },
          { value: 'CONDITION_CHANGED', label: 'Condition changed' },
        ]
      : [
          { value: 'REPAIR_STARTED', label: 'Send for repair' },
          { value: 'CONDITION_CHANGED', label: 'Condition changed' },
        ];
  }

  ngOnInit(): void {
    if (this.action === 'assign') this.initAssign();
    if (this.action === 'maintenance') {
      this.maintenanceForm.patchValue({ action: this.underRepair ? 'REPAIRED' : 'REPAIR_STARTED' });
      this.maintenanceForm.controls.action.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(a => {
        const c = this.maintenanceForm.controls.condition;
        c.setValidators(a === 'CONDITION_CHANGED' ? [Validators.required] : []);
        c.updateValueAndValidity({ emitEvent: false });
      });
    }
  }

  private initAssign(): void {
    const f = this.assignForm.controls;
    f.bedId.disable();
    loadRoomOptions(this.roomService).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: rooms => { this.rooms = rooms; this.cdr.markForCheck(); },
      error: () => this.cdr.markForCheck(),
    });
    f.target.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(t => {
      if (t === 'STORE') {
        f.roomId.disable(); f.bedId.disable(); f.location.disable();
      } else {
        f.roomId.enable(); f.location.enable();
        if (f.roomId.value) f.bedId.enable();
      }
    });
    f.roomId.valueChanges.pipe(
      switchMap(roomId => {
        f.bedId.setValue('');
        this.beds = [];
        if (roomId) f.bedId.enable(); else f.bedId.disable();
        return roomId ? loadBedOptions(this.bedsService, roomId) : of([] as BedOption[]);
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: beds => { this.beds = beds; this.cdr.markForCheck(); },
      error: () => this.cdr.markForCheck(),
    });
  }

  get title(): string {
    switch (this.action) {
      case 'assign': return 'Assign Asset';
      case 'maintenance': return 'Maintenance';
      default: return 'Dispose Asset';
    }
  }

  get subtitle(): string {
    switch (this.action) {
      case 'assign': return 'Move the asset to a room or bed, or back to the store.';
      case 'maintenance': return 'Record a repair or a change in the asset\'s condition.';
      default: return 'Scrap or sell this asset. A disposed asset can no longer change.';
    }
  }

  get currentPlacement(): string {
    return assetPlacement(this.asset);
  }

  get activeFormInvalid(): boolean {
    if (this.action === 'assign') return this.assignForm.invalid;
    if (this.action === 'maintenance') return this.maintenanceForm.invalid;
    return this.disposeForm.invalid;
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onSubmit(): void {
    if (this.isSaving) return;
    if (this.activeFormInvalid) {
      this.assignForm.markAllAsTouched();
      this.maintenanceForm.markAllAsTouched();
      this.disposeForm.markAllAsTouched();
      return;
    }

    let request$: Observable<RoomAssetResponse>;
    let successMsg: string;
    const id = this.asset.id;

    if (this.action === 'assign') {
      const v = this.assignForm.getRawValue();
      request$ = v.target === 'STORE'
        ? this.assetService.assign({ id, toStore: true })
        : this.assetService.assign({
            id,
            roomId: v.roomId,
            roomNumber: this.rooms.find(r => r.id === v.roomId)?.roomNumber,
            bedId: v.bedId || undefined,
            bedNumber: this.beds.find(b => b.id === v.bedId)?.bedNumber,
            location: v.location.trim() || undefined,
          });
      successMsg = v.target === 'STORE' ? 'Asset moved back to the store.' : 'Asset assigned.';
    } else if (this.action === 'maintenance') {
      const v = this.maintenanceForm.getRawValue();
      request$ = this.assetService.maintenance({
        id,
        action: v.action as RoomAssetMaintenanceAction,
        condition: v.condition || undefined,
        cost: v.cost ?? undefined,
        complaintId: v.complaintId.trim() || undefined,
        note: v.note.trim() || undefined,
      });
      successMsg = 'Maintenance recorded.';
    } else {
      const reason = this.disposeForm.getRawValue().reason.trim();
      if (!reason) {
        this.disposeForm.controls.reason.setErrors({ required: true });
        this.disposeForm.markAllAsTouched();
        return;
      }
      request$ = this.confirmService.confirm(
        'Dispose asset',
        `Dispose ${this.asset.name}${this.asset.assetTag ? ' (' + this.asset.assetTag + ')' : ''}? A disposed asset can no longer be changed.`,
        { confirmText: 'Dispose', type: 'danger' },
      ).pipe(
        filter(ok => ok),
        switchMap(() => {
          this.isSaving = true;
          this.cdr.markForCheck();
          return this.assetService.dispose({ id, reason });
        }),
      );
      successMsg = 'Asset disposed.';
    }

    if (this.action !== 'dispose') this.isSaving = true;
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.isSaving = false;
        if (res?.success) {
          this.apiService.openSnackBar(successMsg, 'SUCCESS');
          this.dialogRef.close(true);
        } else if (res?.statusCode === 409) {
          this.apiService.openSnackBar(res.message || 'This asset was changed by someone else. Reload and try again.', 'WARN');
          this.dialogRef.close(true);
        } else if (res) {
          this.apiService.openSnackBar(res.message || 'The action could not be completed.', 'ERROR');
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
