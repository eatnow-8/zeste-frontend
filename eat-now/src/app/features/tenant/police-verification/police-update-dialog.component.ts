import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { PoliceStatus } from '../../../common-library/model';
import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';
import { PoliceRow, PoliceVerificationService } from './police-verification.service';

/** Records what happened at the police station for one tenant. Closes with true after saving. */
@Component({
  selector: 'app-police-update-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal-header">
      <p class="f-18-m mb-0">Police verification</p>
      <small class="text-muted">{{ row.fullName }}</small>
    </div>
    <div class="modal-body">
      <label class="field-label" for="pv-status">Status</label>
      <select id="pv-status" class="form-select" [(ngModel)]="status">
        <option value="NOT_STARTED">Not started</option>
        <option value="SUBMITTED">Submitted</option>
        <option value="VERIFIED">Verified</option>
        <option value="NEEDS_ACTION">Needs action</option>
      </select>
      <label class="field-label mt-3" for="pv-date" [class.required]="status === 'SUBMITTED'">Submitted on</label>
      <input id="pv-date" type="date" class="form-control" [max]="today" [(ngModel)]="submittedOn" />
      <label class="field-label mt-3" for="pv-ref">Police reference number</label>
      <input id="pv-ref" type="text" class="form-control" maxlength="60" [(ngModel)]="referenceNumber" />
      <label class="field-label mt-3" for="pv-file">Acknowledgement (PDF or photo, up to 5 MB)</label>
      <input id="pv-file" type="file" class="form-control" accept=".pdf,.jpg,.jpeg,.png" (change)="onFile($event)" />
      <button type="button" class="btn btn-link px-0" *ngIf="row.ackPath" (click)="downloadAck()">
        Download saved acknowledgement
      </button>
    </div>
    <div class="modal-footer d-flex justify-content-between gap-3">
      <button type="button" class="btn-cancel" mat-dialog-close [disabled]="saving">Cancel</button>
      <button
        type="button"
        class="btn-save"
        (click)="save()"
        [disabled]="saving || (status === 'SUBMITTED' && !submittedOn)"
      >
        <span *ngIf="saving" class="spinner-border spinner-border-sm" role="status"></span> Save
      </button>
    </div>
  `
})
export class PoliceUpdateDialogComponent {
  readonly row = inject<PoliceRow>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<PoliceUpdateDialogComponent>);
  private readonly police = inject(PoliceVerificationService);
  private readonly files = inject(FileService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly today = new Date().toLocaleDateString('en-CA');
  status: PoliceStatus = this.row.status;
  submittedOn = this.row.submittedOn ?? '';
  referenceNumber = this.row.referenceNumber ?? '';
  saving = false;
  private file: File | null = null;

  onFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    if (file && file.size > 5 * 1024 * 1024) {
      this.api.openSnackBar('File size must be under 5MB', 'WARN');
      (event.target as HTMLInputElement).value = '';
      return;
    }
    this.file = file;
  }

  async downloadAck(): Promise<void> {
    const path = this.row.ackPath ?? '';
    const res = await firstValueFrom(this.files.downloadFile(path));
    if (res?.success && res.data?.content) {
      this.files.triggerDownloadFromBase64Blob(res.data.content, path.split('/').pop() || 'acknowledgement');
    }
  }

  async save(): Promise<void> {
    if (this.saving) return;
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
          id: this.row.id,
          status: this.status,
          referenceNumber: this.referenceNumber,
          submittedOn: this.submittedOn || null,
          ...(ackPath ? { ackPath } : {})
        })
      );
      // A refusal is already shown by the global interceptor.
      if (res?.success) this.ref.close(true);
    } catch {
      // Network and HTTP errors are reported by the interceptor too.
    } finally {
      this.saving = false;
      this.cdr.markForCheck();
    }
  }
}
