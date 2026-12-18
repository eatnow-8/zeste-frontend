import { ChangeDetectionStrategy, Component, ElementRef, Inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface SignDialogData { name: string; period: string; }

/** Draw a signature with a finger or mouse; closes with the PNG data URL, or nothing when cancelled. */
@Component({
  selector: 'app-sign-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule],
  templateUrl: './sign-dialog.component.html',
  styleUrl: './sign-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SignDialogComponent {
  @ViewChild('pad', { static: true }) pad!: ElementRef<HTMLCanvasElement>;
  /** Fixed drawing size; the canvas is scaled by CSS and pointer positions are mapped back. */
  readonly width = 600;
  readonly height = 200;
  private drawing = false;
  private points = 0;
  hasInk = false;
  agreed = false;

  constructor(private ref: MatDialogRef<SignDialogComponent, string>, @Inject(MAT_DIALOG_DATA) public data: SignDialogData) {}

  private ctx(): CanvasRenderingContext2D {
    const c = this.pad.nativeElement.getContext('2d') as CanvasRenderingContext2D;
    c.lineWidth = 3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = '#111';
    return c;
  }

  private at(e: PointerEvent): [number, number] {
    const r = this.pad.nativeElement.getBoundingClientRect();
    return [(e.clientX - r.left) * this.width / r.width, (e.clientY - r.top) * this.height / r.height];
  }

  start(e: PointerEvent): void {
    this.drawing = true;
    this.pad.nativeElement.setPointerCapture(e.pointerId);
    const [x, y] = this.at(e);
    const c = this.ctx();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 0.01, y); // a tap leaves a dot
    c.stroke();
    this.points++;
  }

  move(e: PointerEvent): void {
    if (!this.drawing) return;
    const [x, y] = this.at(e);
    const c = this.ctx();
    c.lineTo(x, y);
    c.stroke();
    c.beginPath();
    c.moveTo(x, y);
    // A real signature has some length; one dot or tap does not count.
    if (++this.points > 12 && !this.hasInk) this.hasInk = true;
  }

  end(): void { this.drawing = false; }

  clear(): void {
    this.pad.nativeElement.getContext('2d')?.clearRect(0, 0, this.width, this.height);
    this.points = 0;
    this.hasInk = false;
  }

  get ready(): boolean { return this.hasInk && this.agreed; }

  sign(): void { if (this.ready) this.ref.close(this.pad.nativeElement.toDataURL('image/png')); }
  cancel(): void { this.ref.close(); }
}
