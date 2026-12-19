import { TourComponent } from './shared/tour/tour.component';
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

import { ServiceWorkerModule } from '@angular/service-worker';
import * as Sentry from '@sentry/angular';
import { environment } from '../environments/environment';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AppSnackBar } from './shared/toast/app-snack-bar.service';

// i18n
import { TranslateModule, TranslateLoader } from '@ngx-translate/core';
import { provideTranslateHttpLoader, TranslateHttpLoader } from '@ngx-translate/http-loader';
import { SearchFilterDialogComponent } from './shared/search-filter-dialog/search-filter-dialog.component';
import { AppConfigService } from './shared/services/app-config.service';
import { PromoHostComponent } from './shared/promo-host/promo-host.component';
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

@NgModule({
  declarations: [
    AppComponent,
    HomeComponent
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    SharedModule,
    MaterialModule,
    TourComponent,
    HttpClientModule,
    SearchFilterDialogComponent,
    PlanStatusBannerComponent,
    PromoHostComponent,
    FormsModule,
    ReactiveFormsModule,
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
    // Devtools only in non-production builds: keeps the instrumentation out of the prod bundle
    // and stops state (tokens, PII) being exposed to the Redux DevTools extension.
    environment.production
      ? []
      : StoreDevtoolsModule.instrument({ maxAge: 25, autoPause: true, trace: false, traceLimit: 75 })
  ],
  providers: [
    provideClientHydration(),
    provideAnimationsAsync(),
    provideTranslateHttpLoader({
      prefix: 'assets/i18n/',
      suffix: '.json'
    }),
    // Date adapter for every mat-datepicker in the app (lazy modules and standalone screens).
    provideNativeDateAdapter(),
    // Every snackBar.open() in the app renders the shared flash-bar toast (success green, error red).
    { provide: MatSnackBar, useClass: AppSnackBar },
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
    // Platform config from the CEO: resolves within 2 s whatever happens (cached copy, then defaults).
    {
      provide: APP_INITIALIZER,
      useFactory: (cfg: AppConfigService) => () => cfg.init(),
      deps: [AppConfigService],
      multi: true,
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
