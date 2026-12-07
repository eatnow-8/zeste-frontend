import { APP_INITIALIZER, ErrorHandler, NgModule, isDevMode } from '@angular/core';
import { BrowserModule, provideClientHydration } from '@angular/platform-browser';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { SharedModule } from './shared/shared.module';
import { MaterialModule } from './material/material.module';
import { HomeComponent } from './home/home.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { HTTP_INTERCEPTORS, HttpClientModule, HttpClient } from '@angular/common/http';
import { AuthInterceptor } from './common-library/interceptors/auth.interceptor';
import { CacheInterceptor } from './core/interceptors/cache.interceptor';
import { RateLimitInterceptor } from './common-library/interceptors/rate-limit.interceptor';
import { HttpResilienceInterceptor } from './common-library/interceptors/http-resilience.interceptor';
import { Router } from '@angular/router';
import { GlobalErrorHandler } from './core/handlers/global-error.handler';

import { BaseChartDirective } from 'ng2-charts';
import { Chart, registerables } from 'chart.js';
import { ServiceWorkerModule } from '@angular/service-worker';
import * as Sentry from '@sentry/angular';

// i18n
import { TranslateModule, TranslateLoader } from '@ngx-translate/core';
import { provideTranslateHttpLoader, TranslateHttpLoader } from '@ngx-translate/http-loader';
import { SystemConfigComponent } from './features/config/system-config/system-config.component';
import { ProductConfigComponent } from './features/config/product-config/product-config.component';
import { PaymentConfigComponent } from './features/config/payment-config/payment-config.component';
import { WhatsappConfigComponent } from './features/config/whatsapp-config/whatsapp-config.component';
import { SearchFilterDialogComponent } from './shared/search-filter-dialog/search-filter-dialog.component';
import { PlanStatusBannerComponent } from './features/finance/plan-status-banner/plan-status-banner.component';

// ─── NgRx Store ───────────────────────────────────────────────────────────────
import { StoreModule } from '@ngrx/store';
import { EffectsModule } from '@ngrx/effects';
import { StoreDevtoolsModule } from '@ngrx/store-devtools';
import { authReducer } from './store/auth/auth.reducer';
import { layoutReducer } from './store/layout/layout.reducer';
import { notificationReducer } from './store/notification/notification.reducer';
import { AuthEffects } from './store/auth/auth.effects';
import { NotificationEffects } from './store/notification/notification.effects';

Chart.register(...registerables);

@NgModule({
  declarations: [
    AppComponent,
    HomeComponent,
    SystemConfigComponent,
    ProductConfigComponent,
    PaymentConfigComponent,
    WhatsappConfigComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    SharedModule,
    MaterialModule,
    HttpClientModule,
    SearchFilterDialogComponent,
    PlanStatusBannerComponent,
    FormsModule,
    ReactiveFormsModule,
    BaseChartDirective,
    TranslateModule.forRoot({
      loader: {
        provide: TranslateLoader,
        useClass: TranslateHttpLoader
      },
      defaultLanguage: 'en'
    }),
    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    }),
    // ─── NgRx Store Registration ─────────────────────────────────────────────
    StoreModule.forRoot({
      auth: authReducer,
      layout: layoutReducer,
      notifications: notificationReducer
    }),
    EffectsModule.forRoot([AuthEffects, NotificationEffects]),
    StoreDevtoolsModule.instrument({
      maxAge: 25,
      logOnly: !isDevMode(),
      autoPause: true,
      trace: false,
      traceLimit: 75
    })
  ],
  providers: [
    provideClientHydration(),
    provideAnimationsAsync(),
    provideTranslateHttpLoader({
      prefix: 'assets/i18n/',
      suffix: '.json'
    }),
    // ─── HTTP Interceptors (order matters: rate-limit → auth → cache/de-dup → resilience) ──
    // Resilience sits closest to the network so its retries are invisible to the layers above
    // (one logical request = one rate-limit slot, one cache entry, one error toast).
    {
      provide: HTTP_INTERCEPTORS,
      useClass: RateLimitInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: CacheInterceptor,
      multi: true
    },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: HttpResilienceInterceptor,
      multi: true
    },
    // ─── Custom Global error handler (Sentry + Toasts) ────────────────────────
    {
      provide: ErrorHandler,
      useClass: GlobalErrorHandler,
    },
    {
      provide: Sentry.TraceService,
      deps: [Router],
    },
    {
      provide: APP_INITIALIZER,
      useFactory: () => () => {},
      deps: [Sentry.TraceService],
      multi: true,
    },
  ],
  bootstrap: [AppComponent]
})
export class AppModule { }
