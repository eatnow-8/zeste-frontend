import { ChangeDetectionStrategy, ChangeDetectorRef, Component, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { TourService, TourStep } from './tour.service';
import { LoginService } from '../../auth/login.service';

/** Spotlight + popover that walks through `TourService` steps. Mounted once in the app shell. */
@Component({
  selector: 'app-tour',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *ngIf="steps && step as s">
      <div class="tour-backdrop" *ngIf="!rect" (click)="skip()"></div>
      <div class="tour-spot" *ngIf="rect" [style.top.px]="rect.top - 6" [style.left.px]="rect.left - 6"
        [style.width.px]="rect.width + 12" [style.height.px]="rect.height + 12"></div>
      <div class="tour-card" role="dialog" aria-modal="true" aria-label="App tour" [ngStyle]="cardStyle">
        <div class="tour-count">{{ index + 1 }} of {{ steps.length }}</div>
        <h3>{{ s.title }}</h3>
        <p>{{ s.text }}</p>
        <div class="tour-actions">
          <button type="button" class="tour-link" (click)="skip()" *ngIf="!last">Skip</button>
          <span class="tour-gap"></span>
          <button type="button" class="tour-btn ghost" (click)="go(-1)" *ngIf="index > 0">Back</button>
          <button type="button" class="tour-btn" (click)="last ? skip() : go(1)">{{ last ? 'Done' : 'Next' }}</button>
        </div>
      </div>
    </ng-container>`,
  styles: [`
    .tour-backdrop { position: fixed; inset: 0; background: rgba(15, 23, 42, .6); z-index: 2000; }
    .tour-spot { position: fixed; border-radius: 12px; box-shadow: 0 0 0 9999px rgba(15, 23, 42, .6); z-index: 2000; pointer-events: none; outline: 2px solid #fff; transition: all .2s; }
    .tour-card { position: fixed; z-index: 2001; width: min(340px, calc(100vw - 24px)); background: var(--card-background); color: var(--text-color); border-radius: 14px; padding: 16px; box-shadow: 0 12px 40px rgba(0, 0, 0, .3); }
    .tour-count { font-size: 12px; color: var(--brand-primary); font-weight: 700; text-transform: uppercase; }
    h3 { margin: 4px 0 6px; font-size: 18px; font-weight: 700; }
    p { margin: 0 0 14px; font-size: 14px; line-height: 1.5; color: var(--text-muted); }
    .tour-actions { display: flex; align-items: center; gap: 8px; }
    .tour-gap { flex: 1; }
    .tour-btn { border: 0; background: var(--brand-primary); color: var(--on-brand); font-weight: 700; padding: 8px 18px; border-radius: 8px; cursor: pointer; }
    .tour-btn.ghost { background: var(--card-border); color: var(--text-color); }
    .tour-link { background: none; border: 0; color: #6b7280; cursor: pointer; padding: 8px 4px; }
  `]
})
export class TourComponent implements OnInit {
  private readonly tour = inject(TourService);
  private readonly login = inject(LoginService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  private timer: ReturnType<typeof setTimeout> | undefined;
  steps: TourStep[] | null = null;
  index = 0;
  rect: DOMRect | null = null;
  cardStyle: Record<string, string> = {};

  get step(): TourStep | null { return this.steps ? this.steps[this.index] : null; }
  get last(): boolean { return !!this.steps && this.index === this.steps.length - 1; }

  ngOnInit(): void {
    this.tour.steps$.subscribe(s => { this.steps = s; this.index = 0; this.place(); });
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => this.tour.leftScreen(e.urlAfterRedirects));
    // First time on a signed-in screen (not login or the password-change step): offer the tour once the layout has drawn.
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      filter(e => this.login.isUserLoggedIn() && e.urlAfterRedirects.includes('/core/') && !this.login.isPasswordChangeRequired())
    ).subscribe(() => { clearTimeout(this.timer); this.timer = setTimeout(() => this.tour.auto(), 1200); });
  }

  go(d: number): void { this.index += d; this.place(); }
  skip(): void { this.tour.finish(); }

  @HostListener('document:keydown.escape') onEsc(): void { if (this.steps) this.skip(); }
  @HostListener('window:resize') onResize(): void { if (this.steps) this.place(); }

  private place(): void {
    const sel = this.step?.selector;
    const el = sel ? document.querySelector<HTMLElement>(sel) : null;
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // Wait a frame so a scrolled target has settled before measuring it.
    requestAnimationFrame(() => {
      this.rect = el ? el.getBoundingClientRect() : null;
      this.cardStyle = this.cardPosition();
      this.cdr.markForCheck();
    });
  }

  private cardPosition(): Record<string, string> {
    const r = this.rect, vw = window.innerWidth, vh = window.innerHeight, w = Math.min(340, vw - 24), h = 190, m = 12;
    if (!r) return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    const clampTop = (t: number) => Math.max(m, Math.min(t, vh - h - m));
    const clampLeft = (l: number) => Math.max(m, Math.min(l, vw - w - m));
    // A tall target (like the whole menu): put the card beside it, level with the top, so its buttons are never off screen.
    if (r.height > vh * 0.5) {
      if (vw - r.right >= w + 2 * m) return { top: `${clampTop(r.top + 40)}px`, left: `${r.right + 16}px` };
      if (r.left >= w + 2 * m) return { top: `${clampTop(r.top + 40)}px`, left: `${r.left - w - 16}px` };
      return { top: `${clampTop(vh / 2 - h / 2)}px`, left: `${clampLeft(vw / 2 - w / 2)}px` };
    }
    const left = clampLeft(r.left + r.width / 2 - w / 2);
    // Below the target when there is room, otherwise above it; always kept inside the screen.
    return r.bottom + 16 + h <= vh - m
      ? { top: `${r.bottom + 16}px`, left: `${left}px` }
      : { top: `${clampTop(r.top - 16 - h)}px`, left: `${left}px` };
  }
}
