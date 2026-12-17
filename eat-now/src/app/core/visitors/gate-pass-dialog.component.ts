import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, ElementRef, OnDestroy, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { Visitor, VisitorService } from '../../shared/services/visitor.service';
import { ApiService } from '../../common-library/services/api.service';

interface Detector { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]>; }
type DetectorCtor = new (o: { formats: string[] }) => Detector;

const nowLocal = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

/** Gate: scan or type a visitor pass code, check the visit, and let the guest in. */
@Component({
  selector: 'app-gate-pass-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatIconModule],
  templateUrl: './gate-pass-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GatePassDialogComponent implements OnDestroy {
  private readonly service = inject(VisitorService);
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly ref = inject(MatDialogRef<GatePassDialogComponent, boolean>);

  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;
  /** Camera scanning needs the browser's BarcodeDetector (Chrome / Edge / Android); typing the code always works. */
  readonly canScan = 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
  code = '';
  visit: Visitor | null = null;
  scanning = false;
  busy = false;
  private stream?: MediaStream;

  /** Why this guest should not be let in (empty = fine). */
  get problem(): string {
    const v = this.visit;
    if (!v) return '';
    if (v.status === 'CANCELLED') return 'The tenant cancelled this visit.';
    if (v.status === 'IN') return 'This guest is already inside.';
    if (v.status === 'OUT') return 'This pass was already used and the guest has left.';
    return v.inTime && v.inTime.slice(0, 10) !== nowLocal().slice(0, 10) ? 'This pass is for another day.' : '';
  }

  find(code = this.code): void {
    const c = code.trim();
    if (!c || this.busy) return;
    this.busy = true;
    this.visit = null;
    this.service.pass(c).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => { this.busy = false; this.visit = res.success ? res.data ?? null : null; this.cdr.markForCheck(); },
      error: () => { this.busy = false; this.cdr.markForCheck(); }
    });
  }

  letIn(): void {
    if (!this.visit || this.busy) return;
    this.busy = true;
    this.service.save({ ...this.visit, inTime: nowLocal(), outTime: null }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: res => {
        this.busy = false;
        if (res.success) { this.api.openSnackBar('Guest let in.', 'SUCCESS'); this.ref.close(true); }
        this.cdr.markForCheck();
      },
      error: () => { this.busy = false; this.cdr.markForCheck(); }
    });
  }

  async scan(): Promise<void> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    } catch {
      this.api.openSnackBar('Allow camera access to scan, or type the code.', 'ERROR');
      return;
    }
    this.scanning = true;
    this.cdr.detectChanges();
    const el = this.video!.nativeElement;
    el.srcObject = this.stream;
    await el.play();
    const detector = new (window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector({ formats: ['qr_code'] });
    while (this.scanning) {
      const hit = (await detector.detect(el).catch(() => []))[0];
      // The QR holds a readable card ("Code: ABCD2345 ..."); older QR codes hold just the code.
      if (hit) { this.code = (/Code:\s*([A-Z0-9]{8})/i.exec(hit.rawValue)?.[1] ?? hit.rawValue).trim().toUpperCase(); this.stopScan(); this.find(); break; }
      await new Promise(r => setTimeout(r, 300));
    }
  }

  stopScan(): void {
    this.scanning = false;
    this.stream?.getTracks().forEach(t => t.stop());
    this.cdr.markForCheck();
  }

  ngOnDestroy(): void { this.stopScan(); }
  close(): void { this.ref.close(false); }
}
