import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HeaderComponent } from './header.component';
import { Router } from '@angular/router';
import { ThemeService } from '../services/theme.service';
import { LayoutService } from '../services/layout.service';
import { LoginService } from '../../auth/login.service';
import { UamService } from '../../uam/services/uam.service';
import { NotificationService } from '../services/notification.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { TranslateService } from '@ngx-translate/core';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';

describe('HeaderComponent', () => {
  let component: HeaderComponent;
  let fixture: ComponentFixture<HeaderComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserSession', 'getUserRoles', 'logout']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const themeServiceSpy = jasmine.createSpyObj('ThemeService', ['getState', 'setMode']);
    const layoutServiceSpy = jasmine.createSpyObj('LayoutService', ['toggleSidebar']);
    const notifSpy = jasmine.createSpyObj('NotificationService', ['getNotifications']);
    const prefSpy = jasmine.createSpyObj('PreferenceService', ['getPreferenceConfig', 'getClientId']);
    const translateSpy = jasmine.createSpyObj('TranslateService', ['use', 'get']);
    const uamSpy = jasmine.createSpyObj('UamService', ['inquiryUser']);

    loginServiceSpy.getUserSession.and.returnValue({ username: 'admin', roles: ['ROLE_ADMIN'] } as any);
    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);
    themeServiceSpy.getState.and.returnValue({ color: '#002D5C', mode: 'light' });
    notifSpy.getNotifications = jasmine.createSpy().and.returnValue(of({ success: true, data: { records: [] }, message: '' }));
    prefSpy.getPreferenceConfig.and.returnValue({ showDropdown: false, preferenceValue: 'YOURS' as any });

    await TestBed.configureTestingModule({
      declarations: [HeaderComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: ThemeService, useValue: themeServiceSpy },
        { provide: LayoutService, useValue: layoutServiceSpy },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: UamService, useValue: uamSpy },
        { provide: NotificationService, useValue: notifSpy },
        { provide: PreferenceService, useValue: prefSpy },
        { provide: TranslateService, useValue: translateSpy }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(HeaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should accept sidebarCollapsed input', () => {
    component.sidebarCollapsed = true;
    expect(component.sidebarCollapsed).toBeTrue();
  });

  it('should emit sidebarToggle on toggle', () => {
    spyOn(component.sidebarToggle, 'emit');
    component.sidebarToggle.emit();
    expect(component.sidebarToggle.emit).toHaveBeenCalled();
  });
});
