import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { CommunicationTemplateService } from './communication-template.service';
import { ApiService } from '../../common-library/services/api.service';
import { PreferenceService } from '../../common-library/services/preference.service';

const mockPreference = { getPreferenceValue: () => ({ clientId: 'TEST_CLIENT' }) };

describe('CommunicationTemplateService', () => {
    let service: CommunicationTemplateService;
    let apiSpy: jasmine.SpyObj<ApiService>;

    beforeEach(() => {
        apiSpy = jasmine.createSpyObj('ApiService', ['doPost']);

        TestBed.configureTestingModule({
            imports: [HttpClientTestingModule],
            providers: [
                CommunicationTemplateService,
                { provide: ApiService, useValue: apiSpy },
                { provide: PreferenceService, useValue: mockPreference }
            ]
        });

        service = TestBed.inject(CommunicationTemplateService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    // ─── getAllCommunication ──────────────────────────────────────────────────

    it('getAllCommunication sends correct payload without search', () => {
        const mockRes = { success: true, data: [] };
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.getAllCommunication();

        expect(apiSpy.doPost).toHaveBeenCalledOnceWith(
            jasmine.stringContaining('/communication/templates/all'),
            jasmine.objectContaining({
                requestObject: jasmine.objectContaining({ page: 0, size: 100 })
            })
        );
    });

    it('getAllCommunication includes search term when provided', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.getAllCommunication('wifi');

        expect(apiSpy.doPost).toHaveBeenCalledWith(
            jasmine.any(String),
            jasmine.objectContaining({
                requestObject: jasmine.objectContaining({ search: 'wifi' })
            })
        );
    });

    it('getAllCommunication trims whitespace from search', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.getAllCommunication('  otp  ');

        const call = apiSpy.doPost.calls.mostRecent();
        expect((call.args[1] as any).requestObject.search).toBe('otp');
    });

    it('getAllCommunication omits search key when query is empty string', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.getAllCommunication('');

        const call = apiSpy.doPost.calls.mostRecent();
        expect((call.args[1] as any).requestObject.search).toBeUndefined();
    });

    // ─── saveCommunication ────────────────────────────────────────────────────

    it('saveCommunication spreads template into payload', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);
        const tpl = { templateCode: 'OTP_SEND', subject: 'Your OTP', body: 'Code: {{otp}}' };

        service.saveCommunication(tpl);

        expect(apiSpy.doPost).toHaveBeenCalledWith(
            jasmine.stringContaining('/communication/templates/save'),
            jasmine.objectContaining({ templateCode: 'OTP_SEND', subject: 'Your OTP' })
        );
    });

    // ─── inquiryCommunication ─────────────────────────────────────────────────

    it('inquiryCommunication sends id inside requestObject', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.inquiryCommunication('abc-123');

        expect(apiSpy.doPost).toHaveBeenCalledWith(
            jasmine.stringContaining('/communication/templates/by-id'),
            jasmine.objectContaining({ requestObject: { id: 'abc-123' } })
        );
    });

    // ─── deleteCommunication ──────────────────────────────────────────────────

    it('deleteCommunication sends id inside requestObject', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.deleteCommunication('del-456');

        expect(apiSpy.doPost).toHaveBeenCalledWith(
            jasmine.stringContaining('/communication/templates/delete'),
            jasmine.objectContaining({ requestObject: { id: 'del-456' } })
        );
    });

    // ─── sendTest ─────────────────────────────────────────────────────────────

    it('sendTest sends id and recipient inside requestObject', () => {
        apiSpy.doPost.and.returnValue({ subscribe: () => {} } as any);

        service.sendTest('tpl-789', 'test@example.com');

        expect(apiSpy.doPost).toHaveBeenCalledWith(
            jasmine.stringContaining('/communication/templates/send-test'),
            jasmine.objectContaining({
                requestObject: { id: 'tpl-789', recipient: 'test@example.com' }
            })
        );
    });

    it('sendTest returns an Observable', () => {
        const mockObs = { subscribe: () => {} };
        apiSpy.doPost.and.returnValue(mockObs as any);

        const result = service.sendTest('x', 'y@z.com');

        expect(result).toBe(mockObs as any);
    });
});
