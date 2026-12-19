import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { PromotionsComponent } from './promotions.component';
import { PromoPartnersComponent } from './partners.component';
import { PromoSlotsComponent } from './slots.component';
import { PromoReportsComponent } from './reports.component';

/** Promotions area: each tab's content is created only when the tab is first opened. */
@Component({
  selector: 'app-promotions-shell',
  standalone: true,
  imports: [MatTabsModule, PromotionsComponent, PromoPartnersComponent, PromoSlotsComponent, PromoReportsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-container">
      <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false" mat-align-tabs="start">
        <mat-tab label="Campaigns"><ng-template matTabContent><app-promotions /></ng-template></mat-tab>
        <mat-tab label="Partners"><ng-template matTabContent><div class="pt-3"><app-promo-partners /></div></ng-template></mat-tab>
        <mat-tab label="Banner spaces"><ng-template matTabContent><div class="pt-3"><app-promo-slots /></div></ng-template></mat-tab>
        <mat-tab label="Reports"><ng-template matTabContent><div class="pt-3"><app-promo-reports /></div></ng-template></mat-tab>
      </mat-tab-group>
    </div>`
})
export class PromotionsShellComponent {}
