import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Inject, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import * as QRCode from 'qrcode';
import { Visitor } from '../../../shared/services/visitor.service';
import { TenantService } from '../../../shared/services/tenant.service';
import { ApiService } from '../../../common-library/services/api.service';

const INK = '#0f3d37';
const PAPER = '#ece8e3';

/** The visitor's pass: a card with the QR code and pass code the gate checks, shareable as an image. */
@Component({
  selector: 'app-visitor-pass-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule],
  templateUrl: './visitor-pass-dialog.component.html',
  styles: [`
    .pass { background: ${PAPER}; padding: 24px 20px 18px; text-align: center; }
    .pass-title { font-size: 17px; font-weight: 600; color: #2b2b2b; margin: 0 0 6px; }
    .pass-hint { font-size: 12px; color: #8a6d2f; margin: 0 0 14px; }
    .pass-qr { display: inline-block; background: #f7f3ec; padding: 8px; }
    .pass-qr img { display: block; }
    .pass-or { display: flex; align-items: center; gap: 10px; margin: 12px 0; color: #777; font-size: 11px; }
    .pass-or::before, .pass-or::after { content: ''; flex: 1; border-top: 1px solid #b9b3aa; }
    .pass-code { display: inline-block; background: ${INK}; color: #fff; font-size: 28px; font-weight: 600; letter-spacing: 0.14em; padding: 8px 26px 8px 34px; border-radius: 10px; border: 3px solid #cfd8d5; }
    .pass-when { font-size: 16px; font-weight: 600; color: #2b2b2b; margin: 16px 0 10px; }
    .pass-place { margin: 0; font-size: 13px; color: #444; }
    .pass-place strong { display: block; font-size: 14px; color: #222; }
    .pass-brand { margin: 14px 0 0; font-size: 15px; font-weight: 700; color: ${INK}; letter-spacing: 0.02em; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VisitorPassDialogComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly tenants = inject(TenantService);
  private readonly cdr = inject(ChangeDetectorRef);

  qr = '';
  hostel = '';

  constructor(private ref: MatDialogRef<VisitorPassDialogComponent>, @Inject(MAT_DIALOG_DATA) public visitor: Visitor) { }

  ngOnInit(): void {
    // Any phone camera can read this and show the guard where the visitor is going; the gate app picks the code out of it.
    const payload = ['OneHostel visitor pass', `Code: ${this.visitor.passCode}`, `Visitor: ${this.visitor.visitorName}`,
      `Visiting: ${[this.visitor.tenantName, this.place].filter(Boolean).join(', ') || 'a resident'}`, `On: ${this.when}`].join('\n');
    QRCode.toDataURL(payload, { width: 400, margin: 1, errorCorrectionLevel: 'M' }).then(url => { this.qr = url; this.cdr.markForCheck(); });
    this.hostel = [this.visitor.hostelName, this.visitor.hostelCity].filter(Boolean).join(', ');
    // Older server responses have no hostel name: the resident's own profile carries it.
    if (!this.hostel) this.tenants.getMyProfile().subscribe({
      next: p => { this.hostel = [p?.hostelName, p?.hostelCity].filter(Boolean).join(', '); this.cdr.markForCheck(); },
      error: () => undefined
    });
  }

  private get when(): string { return this.visitor.inTime ? new DatePipe('en-IN').transform(this.visitor.inTime, 'dd MMM yyyy, hh:mm a') ?? '' : ''; }
  get place(): string {
    return [this.visitor.roomNumber ? `Room ${this.visitor.roomNumber}` : '', this.visitor.bedNumber ? `Bed ${this.visitor.bedNumber}` : ''].filter(Boolean).join(' · ');
  }

  get text(): string {
    return `Visitor pass for ${this.visitor.visitorName}${this.when ? ' on ' + this.when : ''}. Show this QR code at the gate. Pass code: ${this.visitor.passCode}`;
  }

  /** Draw the card as a picture so the shared image looks like the one on screen. */
  private async cardBlob(): Promise<Blob> {
    const w = 720, h = 1020, c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    const line = (t: string, y: number, font: string, color: string) => { g.font = font; g.fillStyle = color; g.fillText(t, w / 2, y); };
    const title = this.visitor.tenantName ? `${this.visitor.tenantName} has invited you` : 'You are invited';
    line(`Hey ${this.visitor.visitorName}!`, 90, '600 38px sans-serif', '#2b2b2b');
    line(title, 140, '600 34px sans-serif', '#2b2b2b');
    line('Show this QR code or pass code to the guard at the gate', 195, '24px sans-serif', '#8a6d2f');
    const img = await new Promise<HTMLImageElement>(res => { const i = new Image(); i.onload = () => res(i); i.src = this.qr; });
    g.fillStyle = '#f7f3ec'; g.fillRect(w / 2 - 230, 225, 460, 460);
    g.drawImage(img, w / 2 - 210, 245, 420, 420);
    line('— OR —', 735, '22px sans-serif', '#777');
    g.fillStyle = INK; g.beginPath(); g.roundRect(w / 2 - 190, 765, 380, 90, 18); g.fill();
    g.save(); (g as unknown as { letterSpacing: string }).letterSpacing = '6px';
    line(this.visitor.passCode ?? '', 828, '600 54px sans-serif', '#fff'); g.restore();
    line(this.when, 915, '600 32px sans-serif', '#2b2b2b');
    line(this.hostel || 'Your hostel', 960, '600 28px sans-serif', '#222');
    line(this.place || 'OneHostel', 1000, '26px sans-serif', '#444');
    return new Promise<Blob>((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('no image')), 'image/png'));
  }

  /** Share the card through the phone's share sheet (WhatsApp, SMS...); falls back to a download. */
  async share(): Promise<void> {
    const file = new File([await this.cardBlob()], `visitor-pass-${this.visitor.passCode}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text: this.text }); } catch { /* the user closed the share sheet */ }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  }

  copyCode(): void {
    navigator.clipboard?.writeText(this.visitor.passCode ?? '').then(() => this.api.openSnackBar('Pass code copied.', 'SUCCESS'));
  }

  close(): void { this.ref.close(); }
}
