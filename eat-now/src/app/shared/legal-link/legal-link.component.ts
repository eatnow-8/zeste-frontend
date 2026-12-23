import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { AsyncPipe, NgIf, NgTemplateOutlet } from '@angular/common';
import { map } from 'rxjs/operators';
import { AppConfigService } from '../services/app-config.service';

/** The platform's Terms or Privacy page (System Configuration); plain text while no web address is set. */
@Component({
  selector: 'app-legal-link',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AsyncPipe, NgIf, NgTemplateOutlet],
  template: `<ng-template #text><ng-content></ng-content></ng-template>
<a *ngIf="url$ | async as url; else plain" [href]="url" target="_blank" rel="noopener noreferrer" class="branded-link"
   (click)="$event.stopPropagation()"><ng-container *ngTemplateOutlet="text"></ng-container></a>
<ng-template #plain><ng-container *ngTemplateOutlet="text"></ng-container></ng-template>`,
  // the onboarding checkbox turns pointer events off for its whole label
  styles: [':host a { pointer-events: auto; }'],
})
export class LegalLinkComponent {
  @Input({ required: true }) kind!: 'terms' | 'privacy';
  readonly url$ = inject(AppConfigService).config$.pipe(map(c => {
    const url = this.kind === 'terms' ? c.termsUrl : c.privacyUrl;
    return /^https?:\/\//i.test(url || '') ? url : '';
  }));
}
