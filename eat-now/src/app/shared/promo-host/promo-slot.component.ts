import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { PromoItem, PromoService, PromoSlotCode } from '../services/promo.service';
import { PromoCreativeComponent } from './promo-creative.component';

/** Inline banner slot placed inside a screen: `<app-promo-slot code="HOME_FEED">`. Renders nothing when empty. */
@Component({
  selector: 'app-promo-slot',
  standalone: true,
  imports: [CommonModule, PromoCreativeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="track" *ngIf="items.length" [class.multi]="items.length > 1">
      <div class="card" *ngFor="let i of items; trackBy: trackItem">
        <app-promo-creative [item]="i" [slot]="code" [closable]="true" (closed)="dismiss(i)"></app-promo-creative>
      </div>
    </div>`,
  styles: [`
    :host { display: block; }
    .track { display: flex; gap: 12px; margin: 12px 0; overflow-x: auto; scroll-snap-type: x mandatory; }
    .card { flex: 0 0 100%; aspect-ratio: 16 / 9; scroll-snap-align: start; border-radius: var(--oh-card-radius);
      border: 1px solid var(--card-border); overflow: hidden; }
    .multi .card { flex-basis: 85%; }
  `],
})
export class PromoSlotComponent implements OnInit, OnDestroy {
  @Input({ required: true }) code!: PromoSlotCode;
  items: PromoItem[] = [];
  private sub?: Subscription;

  constructor(private promo: PromoService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.sub = this.promo.slots$.subscribe(s => {
      this.items = (s?.[this.code] ?? []).filter(i => !!i?.mediaUrl).slice(0, 3);
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }

  dismiss(i: PromoItem): void { this.promo.dismiss(i, this.code); }
  trackItem = (_: number, i: PromoItem) => i.creativeId;
}
