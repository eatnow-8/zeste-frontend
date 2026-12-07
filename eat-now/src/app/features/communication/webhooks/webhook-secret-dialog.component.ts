import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Clipboard, ClipboardModule } from '@angular/cdk/clipboard';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { ApiService } from '../../../common-library/services/api.service';

export interface WebhookSecretDialogData {
    webhookName: string;
    /** The one-time signing secret. Lives only in this dialog's memory; never stored. */
    secret: string | null;
    rotated: boolean;
}

/** Shows a webhook signing secret once, with copy-to-clipboard and a clear warning. */
@Component({
    selector: 'app-webhook-secret-dialog',
    standalone: true,
    imports: [CommonModule, MatDialogModule, ClipboardModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="secret-dialog">
      <div class="secret-header d-flex align-items-center gap-2">
        <i class="bi bi-key-fill"></i>
        <p class="f-18-m mb-0">{{ data.rotated ? 'New signing secret' : 'Webhook created' }}</p>
      </div>

      <div class="secret-body">
        <ng-container *ngIf="data.secret; else noSecret">
          <div class="secret-warning" role="alert">
            <i class="bi bi-exclamation-triangle-fill"></i>
            <span><strong>Copy this secret now. You won't see it again.</strong>
              Use it to verify the signature on every request sent to
              <strong>{{ data.webhookName }}</strong>.
              <ng-container *ngIf="data.rotated"> The previous secret no longer works.</ng-container>
            </span>
          </div>
          <label class="field-label">Signing secret</label>
          <div class="secret-box">
            <code class="secret-value">{{ data.secret }}</code>
            <button type="button" class="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              (click)="copy()">
              <i class="bi" [class.bi-clipboard]="!copied" [class.bi-clipboard-check]="copied"></i>
              {{ copied ? 'Copied' : 'Copy' }}
            </button>
          </div>
        </ng-container>
        <ng-template #noSecret>
          <p class="f-14-r mb-0">
            The server did not return a signing secret. Rotate the secret from the webhook list to get a new one.
          </p>
        </ng-template>
      </div>

      <div class="secret-footer d-flex justify-content-end">
        <button type="button" class="btn-save" (click)="close()">
          <i class="bi bi-check2"></i> {{ data.secret ? "I've saved it" : 'Close' }}
        </button>
      </div>
    </div>
  `,
    styles: [`
    .secret-dialog { background: var(--card-background); color: var(--text-color); border-radius: 12px; overflow: hidden; }
    .secret-header { padding: 16px 24px; border-bottom: 1px solid var(--card-border); }
    .secret-header .bi { color: var(--brand-primary); font-size: 18px; }
    .secret-body { padding: 20px 24px; }
    .secret-footer { padding: 14px 24px; border-top: 1px solid var(--card-border); }
    .secret-warning { display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; margin-bottom: 16px;
      border-radius: 8px; background: var(--status-warning-bg); color: var(--status-warning-color); font-size: 13px; line-height: 1.5; }
    .secret-box { display: flex; gap: 8px; align-items: center; padding: 10px 12px; border: 1px dashed var(--card-border);
      border-radius: 8px; background: var(--input-background, transparent); }
    .secret-value { flex: 1; word-break: break-all; font-size: 13px; color: var(--text-color); user-select: all; }
  `]
})
export class WebhookSecretDialogComponent {
    copied = false;

    constructor(
        @Inject(MAT_DIALOG_DATA) public data: WebhookSecretDialogData,
        private dialogRef: MatDialogRef<WebhookSecretDialogComponent>,
        private clipboard: Clipboard,
        private api: ApiService,
        private cdr: ChangeDetectorRef
    ) { }

    copy(): void {
        if (!this.data.secret) return;
        this.copied = this.clipboard.copy(this.data.secret);
        if (!this.copied) {
            this.api.openSnackBar('Could not copy. Select the secret and copy it manually.', 'WARN');
        }
        this.cdr.markForCheck();
    }

    close(): void {
        // Drop the only in-memory reference to the secret.
        this.data.secret = null;
        this.dialogRef.close();
    }
}
