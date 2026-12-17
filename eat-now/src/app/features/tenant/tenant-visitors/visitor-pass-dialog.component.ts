import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import * as QRCode from 'qrcode';
import { Visitor } from '../../../shared/services/visitor.service';
import { ApiService } from '../../../common-library/services/api.service';

/** The visitor's pass: a QR code of the pass code the gate scans, shareable as an image. */
@Component({
  selector: 'app-visitor-pass-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule],
  templateUrl: './visitor-pass-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VisitorPassDialogComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  qr = '';

  constructor(private ref: MatDialogRef<VisitorPassDialogComponent>, @Inject(MAT_DIALOG_DATA) public visitor: Visitor) { }

  ngOnInit(): void {
    QRCode.toDataURL(this.visitor.passCode ?? '', { width: 320, margin: 2 }).then(url => { this.qr = url; this.cdr.markForCheck(); });
  }

  get text(): string {
    const when = this.visitor.inTime ? new Date(this.visitor.inTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    return `Visitor pass for ${this.visitor.visitorName}${when ? ' on ' + when : ''}. Show this QR code at the gate. Pass code: ${this.visitor.passCode}`;
  }

  /** Share the QR image through the phone's share sheet (WhatsApp, SMS...); falls back to a download. */
  async share(): Promise<void> {
    const blob = await (await fetch(this.qr)).blob();
    const file = new File([blob], `visitor-pass-${this.visitor.passCode}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text: this.text }); } catch { /* the user closed the share sheet */ }
    } else {
      this.download();
    }
  }

  download(): void {
    const a = document.createElement('a');
    a.href = this.qr;
    a.download = `visitor-pass-${this.visitor.passCode}.png`;
    a.click();
  }

  copyCode(): void {
    navigator.clipboard?.writeText(this.visitor.passCode ?? '').then(() => this.api.openSnackBar('Pass code copied.', 'SUCCESS'));
  }

  close(): void { this.ref.close(); }
}
