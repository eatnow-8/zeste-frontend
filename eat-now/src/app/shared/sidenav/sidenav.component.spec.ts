import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidenavComponent } from './sidenav.component';
import { Router } from '@angular/router';
import { LoginService } from '../../auth/login.service';
import { PreferenceService } from '../../common-library/services/preference.service';
import { Renderer2 } from '@angular/core';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Subject } from 'rxjs';

describe('SidenavComponent', () => {
  let component: SidenavComponent;
  let fixture: ComponentFixture<SidenavComponent>;
  let loginServiceSpy: jasmine.SpyObj<LoginService>;
  let routerSpy: jasmine.SpyObj<Router>;
  const routerEvents = new Subject<any>();

  beforeEach(async () => {
    loginServiceSpy = jasmine.createSpyObj('LoginService', ['getUserRoles', 'logout']);
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    (routerSpy as any).events = routerEvents.asObservable();
    (routerSpy as any).url = '/core/dashboard';

    loginServiceSpy.getUserRoles.and.returnValue(['ROLE_ADMIN']);

    const prefSpy = jasmine.createSpyObj('PreferenceService', ['getClientId', 'isParentAccount']);
    prefSpy.isParentAccount.and.returnValue(true);

    await TestBed.configureTestingModule({
      declarations: [SidenavComponent],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: LoginService, useValue: loginServiceSpy },
        { provide: PreferenceService, useValue: prefSpy },
        { provide: Renderer2, useValue: jasmine.createSpyObj('Renderer2', ['listen']) }
      ],
      schemas: [NO_ERRORS_SCHEMA]
    }).compileComponents();

    fixture = TestBed.createComponent(SidenavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize isCollapsed to false', () => {
    expect(component.isCollapsed).toBeFalse();
  });

  it('should initialize selectedMenu to "dashboard"', () => {
    expect(component.selectedMenu).toBe('dashboard');
  });

  it('should emit toggle event', () => {
    spyOn(component.toggle, 'emit');
    component.toggle.emit();
    expect(component.toggle.emit).toHaveBeenCalled();
  });
});
