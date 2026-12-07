import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { UamService } from './uam.service';
import { ApiService } from '../../common-library/services/api.service';
import { of } from 'rxjs';
import { TokenService } from '../../common-library/services/token.service';
import { PreferenceService, PreferenceType } from '../../common-library/services/preference.service';
import { environment } from '../../../environments/environment';
import { APIPath } from '../../common-library/api-enum';
import { UamUser, UamRole, UamPrivilege } from '../models/uam.models';

// ─── Mock Data ────────────────────────────────────────────────────────────────

const mockUser: UamUser = {
  id: 'user-001',
  username: 'john.doe',
  email: 'john@example.com',
  active: true,
  clientId: 'CLI-001',
  roleNames: ['ADMIN']
};

const mockRole: UamRole = {
  id: 'role-001',
  roleName: 'ADMIN',
  description: 'Administrator',
  privilegeIds: ['P001'],
  clientId: 'CLI-001'
};

const mockPrivilege: UamPrivilege = {
  id: '1',
  privilegeId: 'P001',
  code: 'PRIV_POST_ZESTECORE_ROOMS_SEARCH',
  description: 'Search rooms',
  method: 'POST',
  api: '/rooms/search'
};

const pagedUsersResponse = {
  success: true, status: 200, message: '',
  data: { content: [mockUser], totalElements: 1, totalPages: 1, page: 0, size: 10 }
};

const pagedRolesResponse = {
  success: true, status: 200, message: '',
  data: { content: [mockRole], totalElements: 1, totalPages: 1, page: 0, size: 10 }
};

const singleUserResponse = { success: true, status: 200, message: 'OK', data: mockUser };
const singleRoleResponse = { success: true, status: 200, message: 'OK', data: mockRole };

const pagedPrivilegesResponse = {
  success: true, status: 200, message: '',
  data: { content: [mockPrivilege], totalElements: 1, totalPages: 1, page: 0, size: 100 }
};

describe('UamService', () => {
  let service: UamService;
  let httpMock: HttpTestingController;
  let tokenServiceSpy: jasmine.SpyObj<TokenService>;
  let preferenceServiceSpy: jasmine.SpyObj<PreferenceService>;
  let apiServiceSpy: jasmine.SpyObj<ApiService>;

  const baseUrl = environment.uamApiBaseUrl;

  beforeEach(() => {
    tokenServiceSpy     = jasmine.createSpyObj('TokenService', ['getAccessToken']);
    preferenceServiceSpy = jasmine.createSpyObj('PreferenceService', ['getPreferenceValue']);
    apiServiceSpy = jasmine.createSpyObj('ApiService', ['doPost']);

    tokenServiceSpy.getAccessToken.and.returnValue('mock-token');
    preferenceServiceSpy.getPreferenceValue.and.returnValue(PreferenceType.YOURS);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        UamService,
        { provide: TokenService,     useValue: tokenServiceSpy },
        { provide: PreferenceService, useValue: preferenceServiceSpy },
        { provide: ApiService, useValue: apiServiceSpy }
      ]
    });

    service  = TestBed.inject(UamService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  // ─── Service Instantiation ───────────────────────────────────────────────────

  describe('Service Creation', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should expose loading$ observable', () => {
      expect(service.loading$).toBeTruthy();
    });

    it('should expose users$ observable', () => {
      expect(service.users$).toBeTruthy();
    });

    it('should expose roles$ observable', () => {
      expect(service.roles$).toBeTruthy();
    });
  });

  // ─── getAllUsers ─────────────────────────────────────────────────────────────

  describe('getAllUsers()', () => {
    const url = `${baseUrl}${APIPath.UAM_USERS_GET_ALL}`;

    it('should POST to the correct URL', () => {
      service.getAllUsers(0, 10).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(pagedUsersResponse);
    });

    it('should include page and size in request body', () => {
      service.getAllUsers(2, 25).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.page).toBe(2);
      expect(req.request.body.requestObject.size).toBe(25);
      req.flush(pagedUsersResponse);
    });

    it('should include Authorization header with Bearer token', () => {
      service.getAllUsers(0, 10).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.headers.get('Authorization')).toBe('Bearer mock-token');
      req.flush(pagedUsersResponse);
    });

    it('should include Content-Type header', () => {
      service.getAllUsers(0, 10).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.headers.get('Content-Type')).toContain('application/json');
      req.flush(pagedUsersResponse);
    });

    it('should return the response data from the API', (done) => {
      service.getAllUsers(0, 10).subscribe(res => {
        expect(res.success).toBeTrue();
        expect(res.data.content[0].username).toBe('john.doe');
        done();
      });
      httpMock.expectOne(url).flush(pagedUsersResponse);
    });

    it('should update users$ subject on success', (done) => {
      service.getAllUsers(0, 10).subscribe();
      httpMock.expectOne(url).flush(pagedUsersResponse);
      service.users$.subscribe(users => {
        if (users.length > 0) {
          expect(users[0].username).toBe('john.doe');
          done();
        }
      });
    });

    it('should handle 401 error with session expired message', (done) => {
      service.getAllUsers(0, 10).subscribe({
        error: (err) => {
          expect(err.message).toBe('Session expired. Please log in again.');
          done();
        }
      });
      httpMock.expectOne(url).flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    });

    it('should handle 403 error with permission denied message', (done) => {
      service.getAllUsers(0, 10).subscribe({
        error: (err) => {
          expect(err.message).toBe('You do not have permission to access these records.');
          done();
        }
      });
      httpMock.expectOne(url).flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    });

    it('should handle network error (status 0)', (done) => {
      service.getAllUsers(0, 10).subscribe({
        error: (err) => {
          expect(err.message).toBe('Cannot connect to UAM server. Please check your connection.');
          done();
        }
      });
      httpMock.expectOne(url).flush(null, { status: 0, statusText: 'Unknown Error' });
    });

    it('should use server error.message when status is not 0/401/403', (done) => {
      service.getAllUsers(0, 10).subscribe({
        error: (err) => {
          expect(err.message).toBe('Custom server message');
          done();
        }
      });
      httpMock.expectOne(url).flush({ message: 'Custom server message' }, { status: 500, statusText: 'Server Error' });
    });
  });

  // ─── createUser ──────────────────────────────────────────────────────────────

  describe('createUser()', () => {
    const url = `${baseUrl}${APIPath.UAM_USERS_CREATE}`;

    it('should POST to the correct URL', () => {
      service.createUser(mockUser).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(singleUserResponse);
    });

    it('should wrap user in requestObject body', () => {
      service.createUser(mockUser).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject).toEqual(mockUser);
      req.flush(singleUserResponse);
    });

    it('should return single user response', (done) => {
      service.createUser(mockUser).subscribe(res => {
        expect(res.data.username).toBe('john.doe');
        done();
      });
      httpMock.expectOne(url).flush(singleUserResponse);
    });
  });

  // ─── updateUser ──────────────────────────────────────────────────────────────

  describe('updateUser()', () => {
    const url = `${baseUrl}${APIPath.UAM_USERS_UPDATE}`;

    it('should POST to the correct URL', () => {
      service.updateUser({ id: mockUser.id as string, active: true }).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(singleUserResponse);
    });

    it('should include the user in requestObject', () => {
      service.updateUser({ id: mockUser.id as string, active: true }).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.id).toBe('user-001');
      req.flush(singleUserResponse);
    });
  });

  // ─── inquiryUser ─────────────────────────────────────────────────────────────

  describe('inquiryUser()', () => {
    const url = `${baseUrl}${APIPath.UAM_USERS_INQUIRY}`;

    it('should POST to the correct URL', () => {
      service.inquiryUser('user-001').subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(singleUserResponse);
    });

    it('should include id in requestObject', () => {
      service.inquiryUser('user-001').subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.id).toBe('user-001');
      req.flush(singleUserResponse);
    });

    it('should return user data', (done) => {
      service.inquiryUser('user-001').subscribe(res => {
        expect(res.success).toBeTrue();
        expect(res.data.username).toBe('john.doe');
        done();
      });
      httpMock.expectOne(url).flush(singleUserResponse);
    });
  });

  // ─── getAllRoles ──────────────────────────────────────────────────────────────

  describe('getAllRoles()', () => {
    const url = `${baseUrl}${APIPath.UAM_ROLES_GET_ALL}`;

    it('should POST to the correct URL', () => {
      service.getAllRoles(0, 10).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(pagedRolesResponse);
    });

    it('should include page and size in request body', () => {
      service.getAllRoles(1, 5).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.page).toBe(1);
      expect(req.request.body.requestObject.size).toBe(5);
      req.flush(pagedRolesResponse);
    });

    it('should update roles$ subject on success', (done) => {
      service.getAllRoles(0, 10).subscribe();
      httpMock.expectOne(url).flush(pagedRolesResponse);
      service.roles$.subscribe(roles => {
        if (roles.length > 0) {
          expect(roles[0].roleName).toBe('ADMIN');
          done();
        }
      });
    });

    it('should return paged roles data', (done) => {
      service.getAllRoles(0, 10).subscribe(res => {
        expect(res.data.content[0].roleName).toBe('ADMIN');
        done();
      });
      httpMock.expectOne(url).flush(pagedRolesResponse);
    });
  });

  // ─── createRole ──────────────────────────────────────────────────────────────

  describe('createRole()', () => {
    const url = `${baseUrl}${APIPath.UAM_ROLES_CREATE}`;

    it('should POST to the correct URL', () => {
      service.createRole(mockRole).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(singleRoleResponse);
    });

    it('should wrap role in requestObject', () => {
      service.createRole(mockRole).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject).toEqual(mockRole);
      req.flush(singleRoleResponse);
    });
  });

  // ─── updateRole ──────────────────────────────────────────────────────────────

  describe('updateRole()', () => {
    const url = `${baseUrl}${APIPath.UAM_ROLES_UPDATE}`;

    it('should POST to the correct URL', () => {
      service.updateRole(mockRole).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(singleRoleResponse);
    });

    it('should include role id in requestObject', () => {
      service.updateRole(mockRole).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.id).toBe('role-001');
      req.flush(singleRoleResponse);
    });
  });

  // ─── inquiryRole ─────────────────────────────────────────────────────────────

  describe('inquiryRole()', () => {
    const url = `${baseUrl}${APIPath.UAM_ROLES_INQUIRY}`;

    it('should POST to the correct URL', () => {
      service.inquiryRole('role-001').subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(singleRoleResponse);
    });

    it('should include id in requestObject', () => {
      service.inquiryRole('role-001').subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.id).toBe('role-001');
      req.flush(singleRoleResponse);
    });

    it('should return role data', (done) => {
      service.inquiryRole('role-001').subscribe(res => {
        expect(res.data.roleName).toBe('ADMIN');
        done();
      });
      httpMock.expectOne(url).flush(singleRoleResponse);
    });
  });

  // ─── getAllPrivileges ─────────────────────────────────────────────────────────

  describe('getAllPrivileges()', () => {
    const url = `${baseUrl}${APIPath.UAM_PRIVILEGES_GET_ALL}`;

    it('should POST to the correct URL', () => {
      service.getAllPrivileges(0, 100).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush(pagedPrivilegesResponse);
    });

    it('should include page and size in request body', () => {
      service.getAllPrivileges(0, 100).subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.page).toBe(0);
      expect(req.request.body.requestObject.size).toBe(100);
      req.flush(pagedPrivilegesResponse);
    });

    it('should return privilege data', (done) => {
      service.getAllPrivileges(0, 100).subscribe(res => {
        expect(res.data.content?.[0]?.privilegeId).toBe('P001');
        done();
      });
      httpMock.expectOne(url).flush(pagedPrivilegesResponse);
    });
  });

  // ─── getAllPrivilegesList ───────────────────────────────────────────────────

  describe('getAllPrivilegesList()', () => {
    const url = `${baseUrl}${APIPath.UAM_PRIVILEGES_GET_ALL}`;
    const priv = (n: number): UamPrivilege => ({ ...mockPrivilege, id: String(n), privilegeId: 'P' + n });

    it('should fetch remaining pages and de-duplicate the combined list', () => {
      let result: UamPrivilege[] = [];
      service.getAllPrivilegesList().subscribe(list => result = list);

      const first = httpMock.expectOne(url);
      expect(first.request.body.requestObject).toEqual({ page: 0, size: 500 });
      first.flush({ success: true, status: 200, message: '', data: { records: [priv(1), priv(2)], totalCount: 4 } });

      const second = httpMock.expectOne(url);
      expect(second.request.body.requestObject).toEqual({ page: 1, size: 2 });
      second.flush({ success: true, status: 200, message: '', data: { records: [priv(2), priv(3)], totalCount: 4 } });

      expect(result.map(p => p.privilegeId)).toEqual(['P1', 'P2', 'P3']);
    });

    it('should error when the first page is not successful', () => {
      let error: Error | undefined;
      service.getAllPrivilegesList().subscribe({ error: (e: Error) => error = e });
      httpMock.expectOne(url).flush({ success: false, status: 400, message: 'No access' });
      expect(error?.message).toBe('No access');
    });
  });

  // ─── createPrivilege / updatePrivilege ──────────────────────────────────────

  describe('createPrivilege() / updatePrivilege()', () => {
    it('should delegate to ApiService.doPost wrapped in requestObject', () => {
      apiServiceSpy.doPost.and.returnValue(of({ success: true }));
      const req = { code: 'X', description: 'd', method: 'POST', api: '/x' } as any;

      service.createPrivilege(req).subscribe();
      expect(apiServiceSpy.doPost).toHaveBeenCalledWith(APIPath.UAM_PRIVILEGES_CREATE, { requestObject: req });

      service.updatePrivilege({ ...req, id: '1' }).subscribe();
      expect(apiServiceSpy.doPost).toHaveBeenCalledWith(APIPath.UAM_PRIVILEGES_UPDATE, { requestObject: { ...req, id: '1' } });
    });
  });

  // ─── logout ──────────────────────────────────────────────────────────────────

  describe('logout()', () => {
    const url = `${baseUrl}${APIPath.AUTH_LOGOUT}`;

    it('should POST to the correct URL', () => {
      service.logout('john.doe').subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.method).toBe('POST');
      req.flush({ success: true, status: 200, message: 'Logged out' });
    });

    it('should include username in requestObject', () => {
      service.logout('john.doe').subscribe();
      const req = httpMock.expectOne(url);
      expect(req.request.body.requestObject.username).toBe('john.doe');
      req.flush({ success: true, status: 200, message: 'Logged out' });
    });
  });

  // ─── Token Handling ──────────────────────────────────────────────────────────

  describe('Token Handling', () => {
    it('should not add Authorization header when token is null', () => {
      tokenServiceSpy.getAccessToken.and.returnValue(null);
      service.getAllUsers(0, 10).subscribe();
      const req = httpMock.expectOne(`${baseUrl}${APIPath.UAM_USERS_GET_ALL}`);
      expect(req.request.headers.has('Authorization')).toBeFalse();
      req.flush(pagedUsersResponse);
    });

    it('should add Authorization header when token is present', () => {
      tokenServiceSpy.getAccessToken.and.returnValue('valid-token');
      service.getAllUsers(0, 10).subscribe();
      const req = httpMock.expectOne(`${baseUrl}${APIPath.UAM_USERS_GET_ALL}`);
      expect(req.request.headers.get('Authorization')).toBe('Bearer valid-token');
      req.flush(pagedUsersResponse);
    });
  });

  // ─── Loading State ───────────────────────────────────────────────────────────

  describe('Loading State', () => {
    it('should emit true while request is in-flight and false after completion', () => {
      const states: boolean[] = [];
      service.loading$.subscribe(v => states.push(v));

      service.getAllUsers(0, 10).subscribe();
      expect(states[states.length - 1]).toBeTrue();

      httpMock.expectOne(`${baseUrl}${APIPath.UAM_USERS_GET_ALL}`).flush(pagedUsersResponse);
      // finalize() resets the flag once the request completes
      expect(states[states.length - 1]).toBeFalse();
    });
  });
});
