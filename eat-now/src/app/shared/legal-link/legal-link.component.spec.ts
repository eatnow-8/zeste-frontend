import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';
import { LegalLinkComponent } from './legal-link.component';
import { AppConfigService } from '../services/app-config.service';

describe('LegalLinkComponent', () => {
  it('links only to a configured web address', () => {
    const config$ = new BehaviorSubject<any>({ termsUrl: 'javascript:alert(1)' });
    TestBed.configureTestingModule({ providers: [{ provide: AppConfigService, useValue: { config$ } }] });
    const fixture = TestBed.createComponent(LegalLinkComponent);
    fixture.componentInstance.kind = 'terms';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a')).toBeNull();

    config$.next({ termsUrl: 'https://example.com/terms' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('https://example.com/terms');
  });
});
