import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { PromoItem, PromoService, PromoSlotCode, PromoSlots } from '../services/promo.service';
import { PromoCreativeComponent } from './promo-creative.component';

export interface PromoView { top?: PromoItem; bottom?: PromoItem; popup?: PromoItem }

/** First item per slot; null/empty slots render nothing. Exported for tests. */
export function pickSlots(slots: PromoSlots | null | undefined): PromoView {
  const first = (c: PromoSlotCode) => slots?.[c]?.find(i => !!i && !!i.mediaUrl);
  return { top: first('TOP_STRIP'), bottom: first('BOTTOM_CARD'), popup: first('APP_OPEN_POPUP') };
}

const POPUP_SHOWN_KEY = 'oh-promo-popup-shown';

/**
 * Renders the three fixed promo slots. Mounted once in the app shell; screens know nothing about it.
 * Any failure renders nothing.
 */
@Component({
  selector: 'app-promo-host',
  standalone: true,
  imports: [CommonModule, PromoCreativeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './promo-host.component.html',
  styleUrls: ['./promo-host.component.scss'],
})
export class PromoHostComponent implements OnInit, OnDestroy {
  view: PromoView = {};
  popup?: PromoItem;
  @ViewChild('dialog') dialog?: ElementRef<HTMLElement>;

  private sub?: Subscription;
  private returnFocus: HTMLElement | null = null;

  constructor(private promo: PromoService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.sub = this.promo.slots$.subscribe(slots => {
      try {
        this.view = pickSlots(slots);
        if (this.view.popup && !this.popup && !this.popupShown()) this.openPopup(this.view.popup);
      } catch {
        this.view = {};
      }
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  dismiss(item: PromoItem, slot: PromoSlotCode): void {
    this.promo.dismiss(item, slot);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.popup) this.closePopup();
  }

  closePopup(): void {
    if (this.popup) this.promo.dismiss(this.popup, 'APP_OPEN_POPUP');
    this.popup = undefined;
    this.returnFocus?.focus?.();
    this.cdr.markForCheck();
  }

  /** Keeps Tab inside the dialog. */
  trapTab(e: Event): void {
    const ev = e as KeyboardEvent;
    const nodes = Array.from(this.dialog?.nativeElement.querySelectorAll<HTMLElement>('button:not([disabled])') ?? []);
    if (!nodes.length) return;
    const first = nodes[0], last = nodes[nodes.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }

  private popupShown(): boolean {
    try { return sessionStorage.getItem(POPUP_SHOWN_KEY) === '1'; } catch { return false; }
  }

  private openPopup(item: PromoItem): void {
    try { sessionStorage.setItem(POPUP_SHOWN_KEY, '1'); } catch { /* ignore */ }
    this.returnFocus = document.activeElement as HTMLElement | null;
    this.popup = item;
    setTimeout(() => this.dialog?.nativeElement.querySelector<HTMLElement>('.close')?.focus(), 0);
  }
}
