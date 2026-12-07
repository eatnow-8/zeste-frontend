import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';

/** Backend template channels (communication-service EmailTemplate.channel). Null/blank means EMAIL. */
export const TEMPLATE_CHANNELS = ['EMAIL', 'SMS', 'WHATSAPP', 'PUSH', 'IN_APP'] as const;

/** Effective channel of a template returned by the backend (old documents have no channel = EMAIL). */
export function templateChannel(t: any): string {
    return (t?.channel && String(t.channel).trim()) ? String(t.channel).toUpperCase() : 'EMAIL';
}

/** Template record returned by templates/by-code. */
export interface TemplateByCode {
    id: string;
    clientId?: string;
    templateCode: string;
    channel: string;
    subject?: string | null;
    body: string;
    active: boolean;
    systemDefault: boolean;
    createdAt?: string;
    updatedAt?: string;
}

/**
 * Message templates. Template endpoints take FLAT JSON (no requestObject envelope) and return
 * raw objects / arrays; errors come back as HTTP 400 {success:false, message}, toasted globally.
 */
@Injectable({
    providedIn: 'root'
})
export class CommunicationTemplateService {

    constructor(private apiService: ApiService) {
        // Remove the old offline mock store that used to fake templates and successes.
        try { localStorage.removeItem('communication_templates'); } catch { /* storage unavailable */ }
    }

    /** All templates for the caller (platform defaults plus the caller's overrides). Filtering is client-side. */
    getAllCommunication(search?: string): Observable<any> {
        const query = search?.trim().toLowerCase();
        return this.apiService.doPost(APIPath.GETALL_COMMUNICATION, {}).pipe(
            map((res: any) => {
                const list: any[] = Array.isArray(res) ? res
                    : Array.isArray(res?.content) ? res.content
                    : (Array.isArray(res?.data) ? res.data : null);
                if (!list) {
                    return { success: false, message: res?.message || 'Unable to load templates', data: [] };
                }
                const data = query
                    ? list.filter(t =>
                        t.templateCode?.toLowerCase().includes(query) ||
                        t.subject?.toLowerCase().includes(query))
                    : list;
                return { success: true, data };
            })
        );
    }

    /** Create or update (upsert key: owner + templateCode + channel). Only declared fields are sent. */
    saveCommunication(template: { templateCode: string; channel: string; subject?: string | null; body: string }): Observable<any> {
        const payload = {
            templateCode: template.templateCode?.trim(),
            channel: template.channel || 'EMAIL',
            subject: template.subject ?? null,
            body: template.body
        };
        return this.apiService.doPost(APIPath.SAVE_COMMUNICATION, payload).pipe(
            map((res: any) => (res && res.id && res.success !== false)
                ? { success: true, data: res }
                : { success: false, message: res?.message || res?.error || 'Template could not be saved' })
        );
    }

    inquiryCommunication(id: string): Observable<any> {
        return this.apiService.doPost(APIPath.INQUIRY_COMMUNICATION, { id }).pipe(
            map((res: any) => (res && res.id)
                ? { success: true, data: res }
                : { success: false, message: res?.message || res?.error || 'Template not found' })
        );
    }

    /**
     * The template that applies to the caller's hostel for a code (hostel override, else platform default).
     * Emits null when there is none. `silent` suppresses the global error toast (used for background checks).
     */
    getByCode(templateCode: string, channel?: string, silent = false): Observable<TemplateByCode | null> {
        const body: { templateCode: string; channel?: string } = { templateCode: templateCode.trim() };
        if (channel) body.channel = channel;
        return this.apiService.doPost(APIPath.COMM_TEMPLATE_BY_CODE, body, silent).pipe(
            map((res: any) => (res && typeof res.id === 'string' && res.success !== false) ? res as TemplateByCode : null)
        );
    }

    deleteCommunication(id: string): Observable<any> {
        return this.apiService.doPost(APIPath.DELETE_COMMUNICATION, { id }).pipe(
            map((res: any) => ({ success: res?.success === true, message: res?.message || res?.error }))
        );
    }

    /** The backend only sends tests to the caller's own login email or phone. */
    sendTest(templateCode: string, channel: string, recipient: string): Observable<any> {
        return this.apiService.doPost(APIPath.SEND_TEST_COMMUNICATION, {
            templateCode,
            channel: channel || 'EMAIL',
            recipient
        }).pipe(
            map((res: any) => ({ success: res?.success === true, message: res?.message || res?.error }))
        );
    }
}
