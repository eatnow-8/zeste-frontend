import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { APIPath } from '../../common-library/api-enum';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { PromoCampaign, PromoCsv, PromoListRequest, PromoPage, PromoPartner, PromoPartnerPage, PromoReport, PromoReportRequest, PromoReportSend, PromoSlotCheck, PromoSlotConfig, PromoStatusAction, PromoUploaded } from './promotions.models';

/** Every HTTP call of the Promotions screen. */
@Injectable({ providedIn: 'root' })
export class PromotionsAdminService {
  private readonly api = inject(ApiService);

  list(req: PromoListRequest): Observable<ApiResponse<PromoPage>> {
    return this.api.doPost<ApiResponse<PromoPage>>(APIPath.PROMO_CAMPAIGNS_LIST, { requestObject: req });
  }
  get(id: string): Observable<ApiResponse<PromoCampaign>> {
    return this.api.doPost<ApiResponse<PromoCampaign>>(APIPath.PROMO_CAMPAIGNS_GET, { requestObject: { id } });
  }
  save(c: PromoCampaign): Observable<ApiResponse<PromoCampaign>> {
    return this.api.doPost<ApiResponse<PromoCampaign>>(APIPath.PROMO_CAMPAIGNS_SAVE, { requestObject: c });
  }
  setStatus(id: string, action: PromoStatusAction): Observable<ApiResponse<PromoCampaign>> {
    return this.api.doPost<ApiResponse<PromoCampaign>>(APIPath.PROMO_CAMPAIGNS_STATUS, { requestObject: { id, action } });
  }
  upload(file: File, kind: 'IMAGE' | 'VIDEO' | 'POSTER'): Observable<ApiResponse<PromoUploaded>> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    return this.api.doPostParams<ApiResponse<PromoUploaded>>(APIPath.PROMO_MEDIA_UPLOAD, fd);
  }

  duplicate(id: string): Observable<ApiResponse<PromoCampaign>> {
    return this.api.doPost<ApiResponse<PromoCampaign>>(APIPath.PROMO_CAMPAIGNS_DUPLICATE, { requestObject: { id } });
  }
  partners(req: { q?: string; active?: boolean; page: number; size: number }): Observable<ApiResponse<PromoPartnerPage>> {
    return this.api.doPost<ApiResponse<PromoPartnerPage>>(APIPath.PROMO_PARTNERS_LIST, { requestObject: req });
  }
  partnerGet(id: string): Observable<ApiResponse<PromoPartner>> {
    return this.api.doPost<ApiResponse<PromoPartner>>(APIPath.PROMO_PARTNERS_GET, { requestObject: { id } });
  }
  partnerSave(p: PromoPartner): Observable<ApiResponse<PromoPartner>> {
    return this.api.doPost<ApiResponse<PromoPartner>>(APIPath.PROMO_PARTNERS_SAVE, { requestObject: p });
  }
  slots(): Observable<ApiResponse<PromoSlotConfig[]>> {
    return this.api.doPost<ApiResponse<PromoSlotConfig[]>>(APIPath.PROMO_SLOTS_LIST, { requestObject: {} });
  }
  slotSave(s: Pick<PromoSlotConfig, 'code' | 'enabled' | 'maxItems' | 'routes'>): Observable<ApiResponse<PromoSlotConfig>> {
    return this.api.doPost<ApiResponse<PromoSlotConfig>>(APIPath.PROMO_SLOTS_SAVE, { requestObject: s });
  }
  slotCheck(route: string, audience: string): Observable<ApiResponse<PromoSlotCheck[]>> {
    return this.api.doPost<ApiResponse<PromoSlotCheck[]>>(APIPath.PROMO_SLOTS_INQUIRY, { requestObject: { route, audience, platform: 'PWA' } });
  }
  report(req: PromoReportRequest): Observable<ApiResponse<PromoReport>> {
    return this.api.doPost<ApiResponse<PromoReport>>(APIPath.PROMO_REPORTS_SUMMARY, { requestObject: req });
  }
  scheduleReport(req: { campaignId?: string; partnerId?: string; recipients: string[]; sendAt: string }): Observable<ApiResponse<PromoReportSend>> {
    return this.api.doPost<ApiResponse<PromoReportSend>>(APIPath.PROMO_REPORT_SCHEDULE_SAVE, { requestObject: req });
  }
  scheduledReports(campaignId?: string): Observable<ApiResponse<PromoReportSend[]>> {
    return this.api.doPost<ApiResponse<PromoReportSend[]>>(APIPath.PROMO_REPORT_SCHEDULE_LIST, { requestObject: { id: campaignId } });
  }
  cancelScheduledReport(id: string): Observable<ApiResponse<PromoReportSend>> {
    return this.api.doPost<ApiResponse<PromoReportSend>>(APIPath.PROMO_REPORT_SCHEDULE_CANCEL, { requestObject: { id } });
  }
  exportCsv(req: PromoReportRequest): Observable<ApiResponse<PromoCsv>> {
    return this.api.doPost<ApiResponse<PromoCsv>>(APIPath.PROMO_REPORTS_EXPORT, { requestObject: req });
  }
}
