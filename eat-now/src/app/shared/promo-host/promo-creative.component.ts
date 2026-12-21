import { AfterViewInit, ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PromoItem, PromoService, PromoSlotCode } from '../services/promo.service';

/** Builds the link for a CTA, or null when the item is not clickable. Exported for tests. */
export function ctaHref(cta: PromoItem['cta']): { href: string; newTab: boolean; fallback?: string } | null {
  const v = (cta?.value ?? '').trim();
  if (!cta || !v) return null;
  if (cta.type === 'URL') return /^https:\/\//i.test(v) ? { href: v, newTab: true } : null;
  if (cta.type === 'APP') {
    // Deep link into the partner's app; web, script and intent schemes are refused (the server checks too).
    const ok = /^[a-z][a-z0-9+.-]{2,29}:\/\/\S*$/.test(v) && !/^(https?|javascript|data|file|blob|vbscript|intent|content):/i.test(v);
    const fb = (cta.fallbackUrl ?? '').trim();
    return ok && /^https:\/\//i.test(fb) ? { href: v, newTab: false, fallback: fb } : null;
  }
  if (cta.type === 'PHONE') return { href: 'tel:' + v.replace(/[^\d+]/g, ''), newTab: false };
  if (cta.type === 'WHATSAPP') {
    const digits = v.replace(/\D/g, '');
    return digits ? { href: 'https://wa.me/' + digits, newTab: true } : null;
  }
  return null;
}

/** One sponsored creative: media, "Sponsored" label, optional close, CTA, impression and click events. */
@Component({
  selector: 'app-promo-creative',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="creative" [class.clickable]="!!link">
      <button type="button" class="media-btn" [disabled]="!link" (click)="open()"
        [attr.aria-label]="item.altText || item.sponsorName || 'Sponsored'">
        <img *ngIf="item.type === 'IMAGE'" [src]="item.mediaUrl" [alt]="item.altText || ''" loading="lazy" (error)="failed = true">
        <video *ngIf="item.type === 'VIDEO'" #video [src]="item.mediaUrl" [poster]="item.posterUrl || ''" muted playsinline
          preload="none" [attr.aria-label]="item.altText || null" (error)="failed = true" (play)="onPlay()" (timeupdate)="onTime()" (ended)="onEnded()"></video>
      </button>
      <button type="button" class="play" *ngIf="item.type === 'VIDEO' && !playing" aria-label="Play video" (click)="play($event)">
        <span aria-hidden="true">&#9654;</span>
      </button>
      <span class="sponsored"><strong>{{ item.sponsoredLabel || 'Sponsored' }}</strong><span *ngIf="item.sponsorName"> · {{ item.sponsorName }}</span></span>
      <button type="button" class="close" *ngIf="item.dismissible !== false && closable" aria-label="Close" (click)="closed.emit()">
        <span aria-hidden="true">&times;</span>
      </button>
    </div>`,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }
    .creative { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--card-background); }
    .media-btn { display: block; width: 100%; height: 100%; padding: 0; border: 0; background: transparent; cursor: default; }
    .clickable .media-btn { cursor: pointer; }
    img, video { display: block; width: 100%; height: 100%; object-fit: cover; }
    .sponsored { position: absolute; left: 6px; bottom: 6px; max-width: calc(100% - 60px); padding: 1px 6px; border-radius: 4px; font-size: 0.6875rem; line-height: 1.4;
      background: var(--card-background); color: var(--text-color); border: 1px solid var(--card-border); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
    .close { position: absolute; top: 0; right: 0; width: 44px; height: 44px; border: 0; background: transparent; cursor: pointer; display: flex; align-items: center; justify-content: center; }
    .close span { width: 28px; height: 28px; border-radius: 50%; background: var(--card-background); color: var(--text-color); border: 1px solid var(--card-border); font-size: 1.25rem; line-height: 26px; text-align: center; }
    .play { position: absolute; inset: 0; margin: auto; width: 48px; height: 48px; border-radius: 50%; border: 0; cursor: pointer; background: var(--brand-primary); color: var(--button-text); }
  `],
})
export class PromoCreativeComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) item!: PromoItem;
  @Input({ required: true }) slot!: PromoSlotCode;
  @Input() closable = false;
  @Output() closed = new EventEmitter<void>();
  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;

  failed = false;
  playing = false;
  private observer?: IntersectionObserver;
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private promo: PromoService, private host: ElementRef<HTMLElement>, private cdr: ChangeDetectorRef) {}

  get link() { return ctaHref(this.item.cta); }

  ngAfterViewInit(): void {
    try {
      this.observer = new IntersectionObserver(([e]) => {
        clearTimeout(this.timer);
        if (e.isIntersecting && e.intersectionRatio >= 0.5) {
          this.timer = setTimeout(() => this.promo.record(this.item, this.slot, 'IMPRESSION'), 1000);
        }
      }, { threshold: [0, 0.5] });
      this.observer.observe(this.host.nativeElement);
      this.autoplay();
    } catch { /* never break the shell */ }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    this.observer?.disconnect();
  }

  open(): void {
    const l = this.link;
    if (!l) return;
    this.promo.record(this.item, this.slot, 'CLICK');
    if (l.fallback) {
      // Try the partner app; if the page is still in front a moment later the app is not installed, so open the web fallback.
      const fb = l.fallback;
      const t = setTimeout(() => { if (document.visibilityState === 'visible') window.open(fb, '_blank', 'noopener,noreferrer'); }, 1500);
      document.addEventListener('visibilitychange', () => clearTimeout(t), { once: true });
      window.location.href = l.href;
    } else if (l.newTab) window.open(l.href, '_blank', 'noopener,noreferrer');
    else window.location.href = l.href;
  }

  onPlay(): void {
    this.playing = true;
    this.promo.record(this.item, this.slot, 'VIDEO_START');
  }

  onTime(): void {
    const v = this.video?.nativeElement;
    if (!v || !v.duration || !isFinite(v.duration)) return;
    const p = v.currentTime / v.duration;
    if (p >= 0.25) this.promo.record(this.item, this.slot, 'VIDEO_Q1');
    if (p >= 0.5) this.promo.record(this.item, this.slot, 'VIDEO_Q2');
    if (p >= 0.75) this.promo.record(this.item, this.slot, 'VIDEO_Q3');
  }

  onEnded(): void {
    this.playing = false;
    this.promo.record(this.item, this.slot, 'VIDEO_COMPLETE'); // the service drops a second completion from a loop
  }

  play(ev: Event): void {
    ev.stopPropagation();
    this.start();
  }

  private autoplay(): void {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (document.visibilityState === 'visible' && !reduced && !conn?.saveData) this.start();
  }

  private start(): void {
    const v = this.video?.nativeElement;
    if (!v) return;
    v.muted = true;
    v.play().then(() => this.cdr.markForCheck()).catch(() => undefined);
  }
}
