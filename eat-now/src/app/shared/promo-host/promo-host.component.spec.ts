import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { PromoSlotComponent } from './promo-slot.component';
import { PromoHostComponent, pickSlots } from './promo-host.component';
import { PromoItem, PromoService, PromoSlots } from '../services/promo.service';

const item = (id: string): PromoItem => ({ campaignId: id, creativeId: id + 'c', type: 'IMAGE', mediaUrl: 'https://cdn.test/' + id + '.jpg', altText: id });

describe('pickSlots', () => {
  it('returns nothing for empty or missing slots', () => {
    expect(pickSlots(undefined)).toEqual({ top: undefined, bottom: undefined, popup: undefined });
    expect(pickSlots({ TOP_STRIP: [] })).toEqual({ top: undefined, bottom: undefined, popup: undefined });
  });

  it('takes the first item of each slot', () => {
    const v = pickSlots({ TOP_STRIP: [item('a'), item('b')], BOTTOM_CARD: [item('c')] });
    expect(v.top?.campaignId).toBe('a');
    expect(v.bottom?.campaignId).toBe('c');
    expect(v.popup).toBeUndefined();
  });
});

describe('PromoHostComponent', () => {
  it('renders nothing when there are no slots', () => {
    const slots$ = new BehaviorSubject<PromoSlots>({});
    TestBed.configureTestingModule({
      imports: [PromoHostComponent],
      providers: [{ provide: PromoService, useValue: { slots$, record: () => undefined, dismiss: () => undefined } }],
    });
    const f = TestBed.createComponent(PromoHostComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.strip, .bottom-card, .backdrop')).toBeNull();
  });
});

describe('PromoSlotComponent', () => {
  it('renders nothing for an empty slot and ignores other slots', () => {
    const slots$ = new BehaviorSubject<PromoSlots>({ TOP_STRIP: [item('a')] });
    TestBed.configureTestingModule({
      imports: [PromoSlotComponent],
      providers: [{ provide: PromoService, useValue: { slots$, record: () => undefined, dismiss: () => undefined } }],
    });
    const f = TestBed.createComponent(PromoSlotComponent);
    f.componentRef.setInput('code', 'HOME_FEED');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.track')).toBeNull();
  });
});
