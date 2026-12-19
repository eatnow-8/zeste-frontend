import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { MatCardModule } from '@angular/material/card';
import { PromotionsComponent } from './promotions.component';
import { PromoPartnersComponent } from './partners.component';
import { PromoSlotsComponent } from './slots.component';
import { PromoReportsComponent } from './reports.component';

/** Promotions area: each tab's content is created only when the tab is first opened. */
@Component({
  selector: 'app-promotions-shell',
  standalone: true,
  imports: [MatTabsModule, MatCardModule, PromotionsComponent, PromoPartnersComponent, PromoSlotsComponent, PromoReportsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    /* Tabs sit right above the table card, outside it; the card keeps its own border. */
    .promo-tabs ::ng-deep .mat-mdc-tab-header { margin-bottom: 12px; }
  `],
  template: `
    <div class="page-container">
      <mat-card class="heading-card mb-3">
        <mat-card-content class="d-flex align-items-center gap-3">
          <div class="heading-icon-wrapper"><i class="bi bi-megaphone"></i></div>
          <div class="heading-content">
            <h1 class="heading-title">Promotions</h1>
            <p class="heading-subtitle">Banners from partner brands that appear inside the tenant and owner apps. Add a picture or video once and it shows in the web app and the Android app.</p>
          </div>
        </mat-card-content>
      </mat-card>
      <div class="promo-tabs">
        <mat-tab-group animationDuration="0ms" mat-stretch-tabs="false" mat-align-tabs="start">
          <mat-tab label="Campaigns"><ng-template matTabContent><app-promotions /></ng-template></mat-tab>
          <mat-tab label="Partners"><ng-template matTabContent><app-promo-partners /></ng-template></mat-tab>
          <mat-tab label="Banner spaces"><ng-template matTabContent><app-promo-slots /></ng-template></mat-tab>
          <mat-tab label="Reports"><ng-template matTabContent><app-promo-reports /></ng-template></mat-tab>
        </mat-tab-group>
      </div>
    </div>`
})
export class PromotionsShellComponent {}
