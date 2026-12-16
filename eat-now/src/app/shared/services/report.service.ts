import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { APIPath } from '../../common-library/api-enum';
import { ApiService } from '../../common-library/services/api.service';
import { TokenService } from '../../common-library/services/token.service';
import { ApiResponse } from '../../common-library/models/api-response.model';

export interface GeneratedReport {
    blob: Blob;
    filename: string;
}

export type ReportCell = string | number | null;

export interface ReportTable {
    title: string;
    subtitle: string;
    columns: string[];
    records: ReportCell[][];
    totalCount: number;
    page: number;
    size: number;
    summaryLines: string[];
}

export interface ReportChart {
    title: string;
    groupBy: string;
    metric: string;
    labels: string[];
    values: number[];
}

export interface ReportCatalogItem {
    reportType: string;
    label: string;
    description: string;
    columns: string[];
    needsDateRange: boolean;
    financial: boolean;
}

export interface ReportTemplate {
    id: string;
    label: string;
    description: string;
    reportType: string;
    columns: string[];
    sortBy: string | null;
    sortDesc: boolean;
    chartGroupBy: string | null;
    chartMetric: string | null;
    chartValueColumn: string | null;
}

export interface SavedReport {
    id?: string;
    name: string;
    folder?: string;
    tags?: string[];
    notes?: string;
    shared?: boolean;
    createdByUsername?: string;
    config: Record<string, any>;
}

export interface ScheduledReport {
    id?: string;
    name: string;
    config: Record<string, any>;
    frequency: 'ONCE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
    dayOfWeek?: number;
    dayOfMonth?: number;
    time: string;
    recipients: string[];
    sendMode: 'WHOLE' | 'NEW_ONLY';
    active?: boolean;
    nextRunAt?: string;
    lastRunAt?: string;
    lastStatus?: string;
}

/** Inventory endpoints answer with `responseObject` instead of `data`. */
export interface InventoryReportResponse<T> {
    success: boolean;
    message: string;
    responseObject: T;
    statusCode: number;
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

    previewTable(requestObject: Record<string, any>): Observable<ApiResponse<ReportTable>> {
        return this.apiService.doPost<ApiResponse<ReportTable>>(APIPath.ZESTE_REPORTS_GET_ALL, { requestObject });
    }

    previewChart(requestObject: Record<string, any>): Observable<ApiResponse<ReportChart>> {
        return this.apiService.doPost<ApiResponse<ReportChart>>(APIPath.ZESTE_REPORTS_CHART, { requestObject });
    }

    getTemplates(): Observable<ApiResponse<ReportTemplate[]>> {
        return this.apiService.doPost<ApiResponse<ReportTemplate[]>>(APIPath.ZESTE_REPORTS_TEMPLATES, {});
    }

    getCatalog(): Observable<ApiResponse<ReportCatalogItem[]>> {
        return this.apiService.doPost<ApiResponse<ReportCatalogItem[]>>(APIPath.ZESTE_REPORTS_CATALOG, {});
    }

    listSavedReports(): Observable<ApiResponse<SavedReport[]>> {
        return this.apiService.doPost<ApiResponse<SavedReport[]>>(APIPath.ZESTE_REPORTS_SAVED_LIST, {});
    }

    saveReport(requestObject: SavedReport): Observable<ApiResponse<SavedReport>> {
        return this.apiService.doPost<ApiResponse<SavedReport>>(APIPath.ZESTE_REPORTS_SAVED_SAVE, { requestObject });
    }

    deleteSavedReport(id: string): Observable<ApiResponse<null>> {
        return this.apiService.doPost<ApiResponse<null>>(APIPath.ZESTE_REPORTS_SAVED_DELETE, { requestObject: { id } });
    }

    listSchedules(): Observable<ApiResponse<ScheduledReport[]>> {
        return this.apiService.doPost<ApiResponse<ScheduledReport[]>>(APIPath.ZESTE_REPORTS_SCHEDULE_LIST, {});
    }

    saveSchedule(requestObject: ScheduledReport): Observable<ApiResponse<ScheduledReport>> {
        return this.apiService.doPost<ApiResponse<ScheduledReport>>(APIPath.ZESTE_REPORTS_SCHEDULE_SAVE, { requestObject });
    }

    deleteSchedule(id: string): Observable<ApiResponse<null>> {
        return this.apiService.doPost<ApiResponse<null>>(APIPath.ZESTE_REPORTS_SCHEDULE_DELETE, { requestObject: { id } });
    }

    runScheduleNow(id: string): Observable<ApiResponse<ScheduledReport>> {
        return this.apiService.doPost<ApiResponse<ScheduledReport>>(APIPath.ZESTE_REPORTS_SCHEDULE_RUN_NOW, { requestObject: { id } });
    }

    previewInventoryTable(requestObject: Record<string, any>): Observable<InventoryReportResponse<ReportTable>> {
        return this.apiService.doPost<InventoryReportResponse<ReportTable>>(APIPath.INV_REPORTS_GET_ALL, { requestObject });
    }

    previewInventoryChart(requestObject: Record<string, any>): Observable<InventoryReportResponse<ReportChart>> {
        return this.apiService.doPost<InventoryReportResponse<ReportChart>>(APIPath.INV_REPORTS_CHART, { requestObject });
    }

    getInventoryCatalog(): Observable<InventoryReportResponse<ReportCatalogItem[]>> {
        return this.apiService.doPost<InventoryReportResponse<ReportCatalogItem[]>>(APIPath.INV_REPORTS_CATALOG, {});
    }

    getInventoryTemplates(): Observable<InventoryReportResponse<ReportTemplate[]>> {
        return this.apiService.doPost<InventoryReportResponse<ReportTemplate[]>>(APIPath.INV_REPORTS_TEMPLATES, {});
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
