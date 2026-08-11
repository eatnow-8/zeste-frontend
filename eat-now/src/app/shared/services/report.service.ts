import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { TokenService } from '../../common-library/services/token.service';

export interface GeneratedReport {
    blob: Blob;
    filename: string;
}

/**
 * Report Service
 * Calls the two report-generation endpoints (/zestecore/reports/generate and
 * /api/v1/inv/reports/generate). Both return raw file bytes (XLSX/PDF) with a
 * Content-Disposition filename on success, but differ on how they signal failure:
 * - zestecore: a real non-2xx HTTP status with a JSON error body.
 * - inventorycore: always HTTP 200, with the JSON error body's own `success` flag
 *   indicating failure (its error example even omits `success` from having any
 *   HTTP-level effect — the transport layer is not to be trusted for this API).
 * Since both are requested with responseType: 'blob', a JSON error body arrives
 * as a Blob either way — this service reads it back out and rejects with the
 * server's own message.
 */
@Injectable({
    providedIn: 'root'
})
export class ReportService {

    constructor(
        private http: HttpClient,
        private apiService: ApiService,
        private tokenService: TokenService
    ) { }

    generateZesteReport(requestObject: Record<string, any>): Observable<GeneratedReport> {
        return this.postForReport(APIPath.ZESTE_REPORTS_GENERATE, requestObject);
    }

    generateInventoryReport(requestObject: Record<string, any>): Observable<GeneratedReport> {
        return this.postForReport(APIPath.INV_REPORTS_GENERATE, requestObject);
    }

    /** Creates a temporary link and clicks it to save the blob to disk, then cleans up. */
    triggerDownload(blob: Blob, filename: string): void {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    }

    private postForReport(endPath: APIPath, requestObject: Record<string, any>): Observable<GeneratedReport> {
        const url = this.apiService.getBaseURL() + endPath;
        const headers = new HttpHeaders({
            'Content-Type': 'application/json',
            Authorization: this.tokenService.getBearerToken()
        });

        return this.http.post(url, { requestObject }, { headers, observe: 'response', responseType: 'blob' }).pipe(
            map(response => {
                const body = response.body as Blob;
                const contentType = response.headers.get('content-type') || '';

                // Both APIs can hand back a JSON error body even though the request
                // asked for a blob — detect it by content-type rather than trusting
                // the HTTP status (inventorycore always returns 200).
                if (contentType.includes('application/json')) {
                    throw body;
                }

                const filename = this.extractFilename(response.headers.get('content-disposition')) || 'report';
                return { blob: body, filename };
            }),
            catchError(err => {
                // A thrown Blob from the map() above, or the .error of a real HTTP
                // error response (also a Blob, since responseType was 'blob').
                const errorBlob: Blob | undefined = err instanceof Blob ? err : err?.error instanceof Blob ? err.error : undefined;
                if (errorBlob) {
                    return this.readErrorBlob(errorBlob);
                }
                return throwError(() => new Error('Failed to generate report.'));
            })
        );
    }

    private readErrorBlob(blob: Blob): Observable<never> {
        return new Observable<never>(subscriber => {
            const reader = new FileReader();
            reader.onload = () => {
                let message = 'Failed to generate report.';
                try {
                    const parsed = JSON.parse(reader.result as string);
                    message = parsed?.message || message;
                } catch {
                    // Not JSON after all — keep the generic message.
                }
                subscriber.error(new Error(message));
            };
            reader.onerror = () => subscriber.error(new Error('Failed to generate report.'));
            reader.readAsText(blob);
        });
    }

    private extractFilename(contentDisposition: string | null): string | null {
        if (!contentDisposition) return null;
        const match = /filename\s*=\s*"?([^";]+)"?/i.exec(contentDisposition);
        return match ? match[1].trim() : null;
    }
}
