import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CommunicationTemplateService, templateChannel } from './communication-template.service';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';

describe('CommunicationTemplateService', () => {
    let service: CommunicationTemplateService;
    let apiSpy: jasmine.SpyObj<ApiService>;

    const templates = [
        { id: '1', templateCode: 'OTP_SEND', subject: 'Your OTP', body: 'Code' },
        { id: '2', templateCode: 'WIFI_INFO', subject: 'Wifi details', body: 'Pwd' }
    ];

    beforeEach(() => {
        apiSpy = jasmine.createSpyObj('ApiService', ['doPost']);
        apiSpy.doPost.and.returnValue(of({}));

        TestBed.configureTestingModule({
            providers: [
                CommunicationTemplateService,
                { provide: ApiService, useValue: apiSpy }
            ]
        });

        service = TestBed.inject(CommunicationTemplateService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('should remove the legacy offline template store on construction', () => {
        localStorage.setItem('communication_templates', '[]');
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
            providers: [CommunicationTemplateService, { provide: ApiService, useValue: apiSpy }]
        });
        TestBed.inject(CommunicationTemplateService);
        expect(localStorage.getItem('communication_templates')).toBeNull();
    });

    // ─── templateChannel ──────────────────────────────────────────────────────

    it('templateChannel defaults to EMAIL and upper-cases the channel', () => {
        expect(templateChannel({})).toBe('EMAIL');
        expect(templateChannel({ channel: '  ' })).toBe('EMAIL');
        expect(templateChannel({ channel: 'sms' })).toBe('SMS');
    });

    // ─── getAllCommunication ──────────────────────────────────────────────────

    it('getAllCommunication posts an empty flat body and wraps an array response', () => {
        apiSpy.doPost.and.returnValue(of(templates));
        let result: any;

        service.getAllCommunication().subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledOnceWith(APIPath.GETALL_COMMUNICATION, {});
        expect(result).toEqual({ success: true, data: templates });
    });

    it('getAllCommunication accepts paged (content) and wrapped (data) responses', () => {
        let result: any;
        apiSpy.doPost.and.returnValue(of({ content: templates }));
        service.getAllCommunication().subscribe(r => result = r);
        expect(result.data.length).toBe(2);

        apiSpy.doPost.and.returnValue(of({ data: [templates[0]] }));
        service.getAllCommunication().subscribe(r => result = r);
        expect(result.data.length).toBe(1);
    });

    it('getAllCommunication filters client-side by trimmed, case-insensitive code or subject', () => {
        apiSpy.doPost.and.returnValue(of(templates));
        let result: any;

        service.getAllCommunication('  wifi  ').subscribe(r => result = r);
        expect(result.data).toEqual([templates[1]]);

        service.getAllCommunication('otp').subscribe(r => result = r);
        expect(result.data).toEqual([templates[0]]);
    });

    it('getAllCommunication returns all templates when the query is empty', () => {
        apiSpy.doPost.and.returnValue(of(templates));
        let result: any;
        service.getAllCommunication('').subscribe(r => result = r);
        expect(result.data.length).toBe(2);
    });

    it('getAllCommunication reports failure when the response has no list', () => {
        apiSpy.doPost.and.returnValue(of({ message: 'Denied' }));
        let result: any;
        service.getAllCommunication().subscribe(r => result = r);
        expect(result).toEqual({ success: false, message: 'Denied', data: [] });
    });

    // ─── saveCommunication ────────────────────────────────────────────────────

    it('saveCommunication sends only declared fields with a trimmed code', () => {
        apiSpy.doPost.and.returnValue(of({ id: 'new-id', templateCode: 'OTP_SEND' }));
        let result: any;

        service.saveCommunication({ templateCode: ' OTP_SEND ', channel: 'SMS', subject: 'Your OTP', body: 'Code: {{otp}}' })
            .subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.SAVE_COMMUNICATION, {
            templateCode: 'OTP_SEND', channel: 'SMS', subject: 'Your OTP', body: 'Code: {{otp}}'
        });
        expect(result.success).toBeTrue();
        expect(result.data.id).toBe('new-id');
    });

    it('saveCommunication defaults channel to EMAIL and subject to null', () => {
        service.saveCommunication({ templateCode: 'X', channel: '', body: 'b' }).subscribe();
        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.SAVE_COMMUNICATION, {
            templateCode: 'X', channel: 'EMAIL', subject: null, body: 'b'
        });
    });

    it('saveCommunication reports failure when the response has no id', () => {
        apiSpy.doPost.and.returnValue(of({ success: false, message: 'Duplicate' }));
        let result: any;
        service.saveCommunication({ templateCode: 'X', channel: 'EMAIL', body: 'b' }).subscribe(r => result = r);
        expect(result).toEqual({ success: false, message: 'Duplicate' });
    });

    // ─── inquiryCommunication ─────────────────────────────────────────────────

    it('inquiryCommunication sends the id as a flat body', () => {
        apiSpy.doPost.and.returnValue(of(templates[0]));
        let result: any;

        service.inquiryCommunication('abc-123').subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.INQUIRY_COMMUNICATION, { id: 'abc-123' });
        expect(result).toEqual({ success: true, data: templates[0] });
    });

    it('inquiryCommunication reports not found when no record comes back', () => {
        let result: any;
        service.inquiryCommunication('missing').subscribe(r => result = r);
        expect(result).toEqual({ success: false, message: 'Template not found' });
    });

    // ─── getByCode ────────────────────────────────────────────────────────────

    it('getByCode sends code (and channel when given) and passes the silent flag', () => {
        const tpl = { id: 't1', templateCode: 'OTP', channel: 'SMS', body: 'b', active: true, systemDefault: false };
        apiSpy.doPost.and.returnValue(of(tpl));
        let result: any;

        service.getByCode(' OTP ', 'SMS', true).subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.COMM_TEMPLATE_BY_CODE, { templateCode: 'OTP', channel: 'SMS' }, true);
        expect(result).toEqual(tpl);
    });

    it('getByCode emits null when there is no template', () => {
        apiSpy.doPost.and.returnValue(of({ success: false }));
        let result: any = 'unset';
        service.getByCode('OTP').subscribe(r => result = r);
        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.COMM_TEMPLATE_BY_CODE, { templateCode: 'OTP' }, false);
        expect(result).toBeNull();
    });

    // ─── deleteCommunication ──────────────────────────────────────────────────

    it('deleteCommunication sends the id as a flat body and maps the result', () => {
        apiSpy.doPost.and.returnValue(of({ success: true, message: 'Deleted' }));
        let result: any;

        service.deleteCommunication('del-456').subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.DELETE_COMMUNICATION, { id: 'del-456' });
        expect(result).toEqual({ success: true, message: 'Deleted' });
    });

    // ─── sendTest ─────────────────────────────────────────────────────────────

    it('sendTest sends template code, channel and recipient', () => {
        apiSpy.doPost.and.returnValue(of({ success: true, message: 'Sent' }));
        let result: any;

        service.sendTest('OTP_SEND', 'SMS', '+911234567890').subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.SEND_TEST_COMMUNICATION, {
            templateCode: 'OTP_SEND', channel: 'SMS', recipient: '+911234567890'
        });
        expect(result).toEqual({ success: true, message: 'Sent' });
    });

    it('sendTest defaults the channel to EMAIL and maps errors', () => {
        apiSpy.doPost.and.returnValue(of({ error: 'Recipient not allowed' }));
        let result: any;

        service.sendTest('X', '', 'y@z.com').subscribe(r => result = r);

        expect(apiSpy.doPost).toHaveBeenCalledWith(APIPath.SEND_TEST_COMMUNICATION, {
            templateCode: 'X', channel: 'EMAIL', recipient: 'y@z.com'
        });
        expect(result).toEqual({ success: false, message: 'Recipient not allowed' });
    });
});
