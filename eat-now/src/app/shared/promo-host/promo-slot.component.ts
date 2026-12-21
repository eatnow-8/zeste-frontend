import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { PromoItem, PromoService, PromoSlotCode } from '../services/promo.service';
import { PromoCreativeComponent } from './promo-creative.component';

const AUTO_MS = 4500;

/**
 * Inline sponsored carousel placed inside a screen: `<app-promo-slot code="HOME_FEED">`.
 * Swipe sideways, auto-advances every few seconds (paused while touched, hovered or with reduced motion),
 * dots show the position, and a tap on a banner opens the partner's page or app. Renders nothing when empty.
 */
@Component({
  selector: 'app-promo-slot',
  standalone: true,
  imports: [CommonModule, PromoCreativeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="wrap" *ngIf="items.length" aria-roledescription="carousel" aria-label="Sponsored offers"
      (mouseenter)="paused = true" (mouseleave)="paused = false" (touchstart)="paused = true" (touchend)="resume()" (focusin)="paused = true" (focusout)="paused = false">
      <div class="track" #track (scroll)="onScroll()">
        <div class="card" *ngFor="let i of items; let n = index; trackBy: trackItem" role="group" [attr.aria-label]="(n + 1) + ' of ' + items.length">
          <app-promo-creative [item]="i" [slot]="code" [closable]="true" (closed)="dismiss(i)"></app-promo-creative>
        </div>
      </div>
      <div class="dots" *ngIf="items.length > 1" aria-hidden="true">
        <span *ngFor="let i of items; let n = index" [class.on]="n === index"></span>
      </div>
    </section>`,
  styles: [`
    :host { display: block; }
    .wrap { margin: 12px 0; }
    .track { display: flex; gap: 12px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
    .track::-webkit-scrollbar { display: none; }
    .card { flex: 0 0 92%; aspect-ratio: 16 / 9; scroll-snap-align: center; border-radius: var(--oh-card-radius);
      border: 1px solid var(--card-border); overflow: hidden; }
    .card:only-child { flex-basis: 100%; }
    .dots { display: flex; justify-content: center; gap: 6px; margin-top: 8px; }
    .dots span { width: 6px; height: 6px; border-radius: 3px; background: var(--card-border); transition: width .2s ease, background .2s ease; }
    .dots span.on { width: 16px; background: var(--brand-primary); }
  `],
})
export class PromoSlotComponent implements OnInit, OnDestroy {
  @Input({ required: true }) code!: PromoSlotCode;
  @ViewChild('track') track?: ElementRef<HTMLElement>;
  items: PromoItem[] = [];
  index = 0;
  paused = false;
  private sub?: Subscription;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private promo: PromoService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.sub = this.promo.slots$.subscribe(s => {
      this.items = (s?.[this.code] ?? []).filter(i => !!i?.mediaUrl).slice(0, 5);
      this.index = 0;
      this.cdr.markForCheck();
    });
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) this.timer = setInterval(() => this.next(), AUTO_MS);
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
    clearInterval(this.timer);
  }

  resume(): void { setTimeout(() => { this.paused = false; }, 3000); }

  private next(): void {
    const el = this.track?.nativeElement;
    if (!el || this.paused || this.items.length < 2 || document.visibilityState !== 'visible') return;
    const card = el.firstElementChild as HTMLElement | null;
    if (!card) return;
    const step = card.offsetWidth + 12;
    const to = this.index + 1 >= this.items.length ? 0 : this.index + 1;
    el.scrollTo({ left: to * step, behavior: 'smooth' });
  }

  onScroll(): void {
    const el = this.track?.nativeElement;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const i = Math.round(el.scrollLeft / (card.offsetWidth + 12));
    if (i !== this.index) { this.index = i; this.cdr.markForCheck(); }
  }

  dismiss(i: PromoItem): void { this.promo.dismiss(i, this.code); }
  trackItem = (_: number, i: PromoItem) => i.creativeId;
}
