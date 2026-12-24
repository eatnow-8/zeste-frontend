import { Component, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, inject } from '@angular/core';
import { SignupService } from '../../../shared/services/signup.service';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Acknowledgement, AcknowledgementContent, AcknowledgementService } from '../../business-acknowledgement/acknowledgement.service';

@Component({
  selector: 'app-acknowledgement-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './acknowledgement-dialog.component.html',
  styleUrls: ['./acknowledgement-dialog.component.scss']
})
export class AcknowledgementDialogComponent implements OnInit {
  private readonly acknowledgements = inject(AcknowledgementService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly data = inject<{ preview?: AcknowledgementContent; selfSignup?: boolean } | null>(MAT_DIALOG_DATA,
    { optional: true });
  private readonly preview = this.data?.preview;
  private readonly signup = inject(SignupService);

  /** A preview or an old version: nothing to agree to. */
  readonly readOnly = !!this.preview;
  content: AcknowledgementContent | null = this.preview ?? null;
  /** Set only once the server's text is on screen; this is what gets accepted. */
  version: number | null = null;
  failed = false;

  constructor(public dialogRef: MatDialogRef<AcknowledgementDialogComponent>) {}

  ngOnInit(): void {
    if (!this.readOnly) this.load();
  }

  load(): void {
    this.failed = false;
    const current$ = this.data?.selfSignup
      ? this.signup.acknowledgement<Acknowledgement>()
      : this.acknowledgements.current();
    current$.subscribe({
      next: response => {
        if (response?.success && response.data) {
          this.content = response.data;
          this.version = response.data.version;
        } else {
          this.failed = true;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.failed = true;
        this.cdr.markForCheck();
      }
    });
  }

  /** Closes with the accepted version number. */
  onAgree(): void {
    if (this.version !== null) this.dialogRef.close(this.version);
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }
}
