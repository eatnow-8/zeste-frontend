import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { LoginService } from './auth/login.service';
import { ThemeService } from './shared/services/theme.service';
import { LayoutService } from './shared/services/layout.service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService } from './common-library/services/api.service';
import { TranslateModule } from '@ngx-translate/core';
import { CUSTOM_ELEMENTS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { Subject } from 'rxjs';

describe('AppComponent', () => {
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let themeServiceSpy: jasmine.SpyObj<ThemeService>;
  let layoutServiceSpy: jasmine.SpyObj<LayoutService>;
  const authState$ = new Subject<boolean>();
  const collapsed$ = new Subject<boolean>();

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['isUserLoggedIn', 'logout', 'getUserSession']);
    themeServiceSpy = jasmine.createSpyObj('ThemeService', ['init', 'getState', 'setMode']);
    layoutServiceSpy = jasmine.createSpyObj('LayoutService', ['setCollapsed', 'toggleSidebar']);
    (layoutServiceSpy as any).collapsed$ = collapsed$.asObservable();
    (loginServiceSpy as any).authState$ = authState$.asObservable();

    loginServiceSpy.isUserLoggedIn.and.returnValue(false);
    themeServiceSpy.getState.and.returnValue({ color: '#002D5C', mode: 'light', fontFamily: 'Inter' } as any);

    await TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      declarations: [AppComponent],
      providers: [
        provideRouter([]),
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: ThemeService, useValue: themeServiceSpy },
        { provide: LayoutService, useValue: layoutServiceSpy },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
        { provide: ApiService, useValue: jasmine.createSpyObj('ApiService', ['openSnackBar']) },
        ChangeDetectorRef
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should have title "oneHostel"', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toBe('oneHostel');
  });

  it('should initialize showInstallButton to false', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.showInstallButton).toBeFalse();
  });

  it('should initialize sidebarCollapsed based on screen width', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(typeof app.sidebarCollapsed).toBe('boolean');
  });

  it('should toggle sidebar on toggleSidebar()', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    const initial = app.sidebarCollapsed;
    app.toggleSidebar();
    expect(app.sidebarCollapsed).toBe(!initial);
  });

  it('asks to refresh for a newer web version, and forces it only below the oldest allowed one', () => {
    const component = TestBed.createComponent(AppComponent).componentInstance;
    const release = component.appConfig.config.release;
    release.latestVersionPwa = '99.0.0';
    release.forceUpdate = true;
    expect(component.updateAvailable).toBeTrue();
    expect(component.updateRequired).toBeFalse();
    release.minVersionPwa = '99.0.0';
    expect(component.updateRequired).toBeTrue();
    delete release.latestVersionPwa;
    delete release.minVersionPwa;
    release.forceUpdate = false;
  });

  it('shows maintenance to every signed-in role except the CEO', () => {
    const component = TestBed.createComponent(AppComponent).componentInstance;
    const login = TestBed.inject(LoginService) as jasmine.SpyObj<any>;
    const before = component.appConfig.config.maintenance;
    component.appConfig.config.maintenance = { enabled: true };
    login.hasAnyRole = (roles: string[]) => roles.includes(login.role);
    for (const [role, signedIn, blocked] of [['SUPER_ADMIN', true, true], ['TENANT', true, true], ['CEO', true, false], ['TENANT', false, false]] as const) {
      login.role = role;
      component.isAuthenticated = signedIn;
      expect(component.maintenanceBlocked).withContext(`${role} signed in: ${signedIn}`).toBe(blocked);
    }
    component.appConfig.config.maintenance = before;
  });

  it('should destroy cleanly', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(() => app.ngOnDestroy()).not.toThrow();
  });
});
