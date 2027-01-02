import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { toDate, toIsoDate } from '../../../shared/utils/form-panel';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { PoliceStatus } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';
import { ConfirmService } from '../../../shared/services/confirm.service';
import { PoliceRow, PoliceVerificationService } from './police-verification.service';

export interface PoliceDialogData {
  rows: PoliceRow[];
  status: PoliceStatus;
}

/** Records what happened at the police station for one or many tenants. Closes with true after saving. */
@Component({
  selector: 'app-police-update-dialog',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .upload-zone {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 16px;
        border: 1px dashed var(--brand-primary);
        border-radius: 4px;
        background: var(--brand-primary-light);
        color: var(--brand-primary);
        cursor: pointer;
        position: relative;
        transition: background 0.15s;
      }
      .upload-zone:hover,
      .upload-zone.drag {
        background: color-mix(in srgb, var(--brand-primary) 16%, white);
      }
      .upload-zone input {
        position: absolute;
        inset: 0;
        opacity: 0;
        cursor: pointer;
        width: 100%;
      }
      .upload-zone i {
        font-size: 26px;
      }
      .upload-zone .upload-title {
        font-weight: 600;
        font-size: 14px;
        color: var(--text-color);
      }
      .upload-zone .upload-hint {
        font-size: 12px;
        color: var(--text-muted, #64748b);
      }
      .file-chip {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 14px;
        border: 1px solid var(--card-border, #e2e8f0);
        border-radius: 4px;
        background: var(--slate-50, #f8fafc);
      }
      .file-chip .file-ico {
        flex: 0 0 40px;
        height: 40px;
        border-radius: 4px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #fee2e2;
        color: #b91c1c;
        font-size: 20px;
      }
      .file-chip .file-ico.img {
        background: #dbeafe;
        color: #1d4ed8;
      }
      .file-chip .file-meta {
        min-width: 0;
        flex: 1;
        display: flex;
        flex-direction: column;
      }
      .file-chip .file-name {
        font-weight: 500;
        font-size: 14px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .file-chip .file-size {
        font-size: 12px;
        color: var(--text-muted, #64748b);
      }
      .saved-ack {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        margin-top: 10px;
        padding: 0;
        border: 0;
        background: none;
        color: var(--brand-primary);
        font-weight: 500;
        font-size: 13px;
        cursor: pointer;
      }
    `
  ],
  template: `
    <div class="side-panel">
      <div class="side-panel-header d-flex align-items-center justify-content-between">
        <div>
          <p class="f-18-m mb-0">Police verification</p>
          <small class="text-muted">{{ bulk ? data.rows.length + ' tenants selected' : row.fullName }}</small>
        </div>
        <button type="button" class="dialog-close-btn" mat-dialog-close [disabled]="saving" aria-label="Close">
          <i class="bi bi-x-lg"></i>
        </button>
      </div>

      <div class="side-panel-body">
        <div class="row g-3">
          <div class="col-12">
            <label class="field-label">Status</label>
            <mat-form-field appearance="outline" class="w-100" subscriptSizing="dynamic">
              <mat-icon matPrefix>local_police</mat-icon>
              <mat-select [(ngModel)]="status" placeholder="Select" aria-label="Status">
                <mat-option value="NOT_STARTED">Not started</mat-option>
                <mat-option value="SUBMITTED">Submitted</mat-option>
                <mat-option value="VERIFIED">Verified</mat-option>
                <mat-option value="NEEDS_ACTION">Needs action</mat-option>
              </mat-select>
            </mat-form-field>
          </div>
          <div class="col-12" *ngIf="status !== 'NOT_STARTED'">
            <label class="field-label" [class.required]="status === 'SUBMITTED'">Submitted on</label>
            <mat-form-field appearance="outline" class="w-100" subscriptSizing="dynamic">
              <mat-icon matPrefix>event</mat-icon>
              <input
                matInput
                [matDatepicker]="picker"
                [min]="minDate"
                [max]="todayDate"
                readonly
                placeholder="Select date"
                (click)="picker.open()"
                [ngModel]="toDate(submittedOn)"
                (ngModelChange)="submittedOn = toIsoDate($event)"
                aria-label="Submitted on"
              />
              <mat-datepicker-toggle matIconSuffix [for]="picker"></mat-datepicker-toggle>
              <mat-datepicker #picker></mat-datepicker>
            </mat-form-field>
          </div>
          <p class="col-12 text-muted f-12-r mb-0" *ngIf="bulk">
            To add an acknowledgement number or file, use Update on one tenant.
          </p>
          <div class="col-12" *ngIf="!bulk">
            <label class="field-label">Acknowledgement number</label>
            <mat-form-field appearance="outline" class="w-100" subscriptSizing="dynamic">
              <mat-icon matPrefix>tag</mat-icon>
              <input
                matInput
                maxlength="60"
                [(ngModel)]="referenceNumber"
                placeholder="Receipt or acknowledgement no. (optional)"
                aria-label="Acknowledgement number"
              />
            </mat-form-field>
          </div>
          <div class="col-12" *ngIf="!bulk">
            <label class="field-label">Acknowledgement</label>
            <div class="file-chip" *ngIf="file; else zone">
              <span class="file-ico" [class.img]="!isPdf(file)"
                ><i class="bi" [ngClass]="isPdf(file) ? 'bi-file-earmark-pdf' : 'bi-file-earmark-image'"></i
              ></span>
              <span class="file-meta"
                ><span class="file-name" [title]="file.name">{{ file.name }}</span
                ><span class="file-size">{{ sizeLabel(file) }}</span></span
              >
              <button type="button" class="icon-btn" title="Remove" aria-label="Remove file" (click)="clearFile()">
                <i class="bi bi-trash text-danger"></i>
              </button>
            </div>
            <ng-template #zone>
              <label
                class="upload-zone"
                [class.drag]="dragging"
                (dragover)="$event.preventDefault(); dragging = true"
                (dragleave)="dragging = false"
                (drop)="onDrop($event)"
              >
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  (change)="onFile($event)"
                  aria-label="Upload acknowledgement"
                />
                <i class="bi bi-cloud-arrow-up" aria-hidden="true"></i>
                <span class="d-flex flex-column">
                  <span class="upload-title">{{
                    row.ackPath ? 'Replace acknowledgement' : 'Upload acknowledgement'
                  }}</span>
                  <span class="upload-hint">Click or drop a PDF or photo here, up to 5 MB</span>
                </span>
              </label>
            </ng-template>
            <button type="button" class="saved-ack" *ngIf="row.ackPath && !file" (click)="downloadAck()">
              <i class="bi bi-download"></i> Download saved acknowledgement
            </button>
          </div>
        </div>
      </div>

      <div class="side-panel-footer d-flex justify-content-end gap-3">
        <button type="button" class="btn-cancel" mat-dialog-close [disabled]="saving">
          <i class="bi bi-x-lg"></i> Cancel
        </button>
        <button
          type="button"
          class="btn-save"
          (click)="save()"
          [disabled]="saving || (status === 'SUBMITTED' && !submittedOn)"
        >
          <span *ngIf="saving" class="spinner-border spinner-border-sm" role="status"></span>
          <i *ngIf="!saving" class="bi bi-check-lg"></i> Save
        </button>
      </div>
    </div>
  `
})
export class PoliceUpdateDialogComponent {
  readonly data = inject<PoliceDialogData>(MAT_DIALOG_DATA);
  readonly row = this.data.rows[0];
  readonly bulk = this.data.rows.length > 1;
  private readonly ref = inject(MatDialogRef<PoliceUpdateDialogComponent>);
  private readonly police = inject(PoliceVerificationService);
  private readonly files = inject(FileService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly confirm = inject(ConfirmService);

  readonly todayDate = new Date();
  /** The police cannot be told about a tenant before they arrive. */
  readonly minDate = toDate(this.data.rows.map(r => r.checkInDate).sort().pop() ?? '');
  readonly toDate = toDate;
  readonly toIsoDate = toIsoDate;
  dragging = false;
  status: PoliceStatus = this.data.status;
  submittedOn = this.bulk
    ? this.data.status === 'SUBMITTED'
      ? toIsoDate(new Date())
      : ''
    : (this.row.submittedOn ?? '');
  referenceNumber = this.row.referenceNumber ?? '';
  saving = false;
  file: File | null = null;

  isPdf(f: File): boolean {
    return f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
  }
  sizeLabel(f: File): string {
    return f.size >= 1048576 ? `${(f.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(f.size / 1024))} KB`;
  }
  clearFile(): void {
    this.file = null;
  }

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.pick(input.files?.[0] ?? null);
    input.value = '';
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging = false;
    this.pick(event.dataTransfer?.files?.[0] ?? null);
  }

  private pick(file: File | null): void {
    if (!file) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) {
      this.api.openSnackBar('Choose a PDF, JPG or PNG file', 'WARN');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.api.openSnackBar('File size must be under 5MB', 'WARN');
      return;
    }
    this.file = file;
    this.cdr.markForCheck();
  }

  async downloadAck(): Promise<void> {
    const path = this.row.ackPath ?? '';
    const res = await firstValueFrom(this.files.downloadFile(path));
    if (res?.success && res.data?.content) {
      this.files.triggerDownloadFromBase64Blob(res.data.content, path.split('/').pop() || 'acknowledgement');
    }
  }

  /** Verified although nothing shows that anything was ever submitted. */
  get lacksProof(): boolean {
    if (this.status !== 'VERIFIED' || this.submittedOn) return false;
    if (!this.bulk && (this.referenceNumber.trim() || this.file)) return false;
    return this.data.rows.some(r => !r.submittedOn && !r.referenceNumber && !r.ackPath);
  }

  async save(): Promise<void> {
    if (this.saving) return;
    if (this.lacksProof) {
      const ok = await firstValueFrom(
        this.confirm.confirm(
          'Verify without proof?',
          'There is no submission date, acknowledgement number or file.',
          { confirmText: 'Mark verified' }
        )
      );
      if (!ok) return;
    }
    this.saving = true;
    try {
      let ackPath: string | undefined;
      if (this.file) {
        const upload = await firstValueFrom(this.files.uploadFiles([this.file]));
        if (!upload?.success || !upload.data?.length) {
          this.api.openSnackBar('Could not upload the acknowledgement. Try again.', 'ERROR');
          return;
        }
        ackPath = upload.data[0];
      }
      const res = await firstValueFrom(
        this.police.update({
          ids: this.data.rows.map(r => r.id),
          status: this.status,
          ...(this.bulk ? {} : { referenceNumber: this.referenceNumber }),
          submittedOn: this.status === 'NOT_STARTED' ? null : this.submittedOn || null,
          ...(ackPath ? { ackPath } : {})
        })
      );
      // A refusal is already shown by the global interceptor.
      if (res?.success) {
        this.api.openSnackBar('Police verification updated', 'SUCCESS');
        this.ref.close(true);
      }
    } catch {
      // Network and HTTP errors are reported by the interceptor too.
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }
}
