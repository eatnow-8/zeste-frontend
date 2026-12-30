import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { APIPath } from '../../../common-library/api-enum';
import { ApiResponse } from '../../../common-library/models/api-response.model';
import { ApiService } from '../../../common-library/services/api.service';
import { FileService } from '../../../shared/services/file.service';
import { trackRow } from '../../../common-library/utils/track-by';

export interface ImportRow {
  row: number;
  floor: string;
  room: string;
  bed: number | null;
  name: string;
  status: 'READY' | 'VACANT' | 'SKIPPED' | 'ERROR' | 'IMPORTED';
  message: string;
  joined?: string | null;
  rent?: number | null;
  deposit?: number | null;
  dues?: number | null;
  nextDue?: string | null;
}

export interface ImportResult {
  headers: string[];
  fields: { key: string; label: string; required: boolean }[];
  mapping: Record<string, number>;
  rows: ImportRow[];
  ready: number;
  vacant: number;
  skipped: number;
  errors: number;
  newRooms: number;
  newBeds: number;
  problem: string | null;
  residentsAdded: number;
  loginsSent: number;
  remaining: number;
  loginsFrom?: number;
}

const MAX_BYTES = 2 * 1024 * 1024;

/** Brings a hostel's existing rooms and residents in from Excel: choose, check, import. */
@Component({
  selector: 'app-tenant-import-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatButtonModule, MatCheckboxModule, MatProgressBarModule],
  templateUrl: './tenant-import-dialog.component.html',
  styleUrl: './tenant-import-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenantImportDialogComponent {
  private readonly api = inject(ApiService);
  private readonly files = inject(FileService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogRef = inject<MatDialogRef<TenantImportDialogComponent, boolean>>(MatDialogRef);

  readonly trackRow = trackRow;
  fileName = '';
  fileError = '';
  result: ImportResult | null = null;
  mapping: Record<string, number> = {};
  sendLogins = false;
  busy = false;
  finished = false;
  added = 0;
  logins = 0;

  private content = '';
  private changed = false;
  private loginsFrom = 0;

  downloadSample(): void {
    this.api.doPost<ApiResponse<{ fileName: string; content: string }>>(APIPath.TENANT_IMPORT_TEMPLATE, { requestObject: {} })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: res => {
          if (res.success && res.data) this.files.triggerDownloadFromBase64Blob(res.data.content, res.data.fileName);
        },
        error: () => { /* the interceptor shows the message */ }
      });
  }

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // choosing the corrected file again must fire
    if (!file) return;
    this.result = null;
    this.finished = false;
    this.content = '';
    this.fileName = file.name;
    this.fileError = !/\.xlsx?$/i.test(file.name) ? 'Choose an Excel file (.xlsx or .xls).'
      : file.size > MAX_BYTES ? 'The file is larger than 2 MB. Split it into parts.' : '';
    if (this.fileError) return;
    const reader = new FileReader();
    reader.onload = () => this.load(String(reader.result).split(',')[1] ?? '');
    reader.readAsDataURL(file);
  }

  /** Check the file without saving anything. */
  load(content: string): void {
    this.content = content;
    this.mapping = {};
    this.send(true, false);
  }

  setColumn(field: string, column: number): void {
    if (column < 0) delete this.mapping[field];
    else this.mapping[field] = column;
    this.send(true, true);
  }

  import(): void {
    this.added = 0;
    this.logins = 0;
    this.loginsFrom = 0;
    this.send(false, true);
  }

  get canImport(): boolean {
    const r = this.result;
    if (!r || r.problem || this.busy || this.finished) return false;
    return r.ready + r.vacant > 0 || (this.sendLogins && r.skipped > 0);
  }

  close(): void {
    this.dialogRef.close(this.changed);
  }

  private send(dryRun: boolean, useMapping: boolean): void {
    this.busy = true;
    this.cdr.markForCheck();
    this.api.doPost<ApiResponse<ImportResult>>(APIPath.TENANT_IMPORT_RUN, {
      requestObject: {
        content: this.content,
        mapping: useMapping ? this.mapping : null,
        dryRun,
        sendLogins: this.sendLogins,
        loginsFrom: dryRun ? 0 : this.loginsFrom
      }
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => this.onResult(res, dryRun),
      error: () => {
        // A timed-out import may have saved some rows: running it again skips them.
        this.busy = false;
        this.changed = this.changed || !dryRun;
        this.cdr.markForCheck();
      }
    });
  }

  private onResult(res: ApiResponse<ImportResult>, dryRun: boolean): void {
    this.busy = false;
    const data = res.data;
    if (res.success && data) {
      this.result = data;
      this.mapping = { ...data.mapping };
      if (!dryRun) {
        this.changed = true;
        window.dispatchEvent(new Event('branchConfigChanged')); // the import can add rooms: refresh bed usage
        this.added += data.residentsAdded;
        this.logins += data.loginsSent;
        // The server works in short turns; carry on while each turn gets further.
        const checked = data.loginsFrom ?? 0;
        const progressed = data.residentsAdded > 0 || checked > this.loginsFrom || data.rows.some(r => r.status === 'IMPORTED');
        this.loginsFrom = checked;
        if (data.remaining > 0 && progressed) {
          this.send(false, true);
          return;
        }
        this.finished = data.remaining === 0;
      }
    }
    this.cdr.markForCheck();
  }
}
