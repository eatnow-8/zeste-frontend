import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../../common-library/api-enum';
import { ApiService } from '../../../common-library/services/api.service';
import { TokenService } from '../../../common-library/services/token.service';
import {
  InvCriteria,
  InvResponse,
  QrDecodedPayload,
  RoomAssetAssignRequest,
  RoomAssetDisposeRequest,
  RoomAssetListResponse,
  RoomAssetMaintenanceRequest,
  RoomAssetResponse,
  RoomAssetSaveRequest,
} from './room-asset.models';

/** Room asset register (inventorycore `/api/v1/inv/assets/*`) plus the QR label helpers (`/api/v1/inv/qr/*`). */
@Injectable({ providedIn: 'root' })
export class RoomAssetService {
  constructor(
    private apiService: ApiService,
    private http: HttpClient,
    private tokenService: TokenService,
  ) {}

  create(asset: RoomAssetSaveRequest): Observable<RoomAssetResponse> {
    return this.apiService.doPost<RoomAssetResponse>(APIPath.INV_ASSET_CREATE, { requestObject: asset });
  }

  update(asset: RoomAssetSaveRequest & { id: string }): Observable<RoomAssetResponse> {
    return this.apiService.doPost<RoomAssetResponse>(APIPath.INV_ASSET_UPDATE, { requestObject: asset });
  }

  /** Put the asset in a room/bed/location, or back to the store with `toStore: true`. Refused while under repair. */
  assign(req: RoomAssetAssignRequest): Observable<RoomAssetResponse> {
    return this.apiService.doPost<RoomAssetResponse>(APIPath.INV_ASSET_ASSIGN, { requestObject: req });
  }

  maintenance(req: RoomAssetMaintenanceRequest): Observable<RoomAssetResponse> {
    return this.apiService.doPost<RoomAssetResponse>(APIPath.INV_ASSET_MAINTENANCE, { requestObject: req });
  }

  dispose(req: RoomAssetDisposeRequest): Observable<RoomAssetResponse> {
    return this.apiService.doPost<RoomAssetResponse>(APIPath.INV_ASSET_DISPOSE, { requestObject: req });
  }

  /** By id, or by assetTag (what a QR scan gives). Returns the asset with its full history. */
  inquiry(by: { id?: string; assetTag?: string }): Observable<RoomAssetResponse> {
    return this.apiService.doPost<RoomAssetResponse>(APIPath.INV_ASSET_INQUIRY, { requestObject: by });
  }

  getAll(page = 0, size = 20, sortField = 'createdAt', sortOrder: 'ASC' | 'DESC' = 'DESC'): Observable<RoomAssetListResponse> {
    return this.apiService.doPost<RoomAssetListResponse>(APIPath.INV_ASSET_GET_ALL, {
      requestObject: {}, page, size, sortField, sortOrder,
    });
  }

  search(
    criteriaList: InvCriteria[], page = 0, size = 20,
    sortField = 'createdAt', sortOrder: 'ASC' | 'DESC' = 'DESC',
  ): Observable<RoomAssetListResponse> {
    return this.apiService.doPost<RoomAssetListResponse>(APIPath.INV_ASSET_SEARCH, {
      requestObject: {}, page, size, sortField, sortOrder, criteriaList,
    });
  }

  /** QR label PNG for printing (assets/download {id}). */
  downloadLabel(id: string): Observable<HttpResponse<Blob>> {
    return this.postForBlob(APIPath.INV_ASSET_DOWNLOAD, { requestObject: { id } }, 'image/png');
  }

  /** Base64 QR image for on-screen display (qr/generate). */
  generateQr(payload: Record<string, unknown>): Observable<InvResponse<string | Record<string, unknown>>> {
    return this.apiService.doPost<InvResponse<string | Record<string, unknown>>>(APIPath.INV_QR_GENERATE, { requestObject: payload });
  }

  /** QR PNG from any payload (qr/download). */
  downloadQr(payload: Record<string, unknown>): Observable<HttpResponse<Blob>> {
    return this.postForBlob(APIPath.INV_QR_DOWNLOAD, { requestObject: payload }, 'image/png');
  }

  /** Decode an uploaded QR photo (PNG/JPEG, max 2 MB) into the JSON it encodes. */
  uploadQr(file: File): Observable<InvResponse<QrDecodedPayload | string>> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.apiService.doPostParams<InvResponse<QrDecodedPayload | string>>(APIPath.INV_QR_UPLOAD, formData);
  }

  /** Saves a blob response with the server's file name when it sends one. */
  saveBlob(res: HttpResponse<Blob>, fallbackName: string): boolean {
    if (!res.body || res.body.size === 0) return false;
    const cd = res.headers.get('Content-Disposition') || '';
    const match = /filename="?([^";]+)"?/i.exec(cd);
    const fileName = match ? match[1] : fallbackName;
    const url = window.URL.createObjectURL(res.body);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    return true;
  }

  private postForBlob(path: APIPath, body: unknown, accept: string): Observable<HttpResponse<Blob>> {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json; charset=utf-8', Accept: `${accept}, */*` });
    const token = this.tokenService.getAccessToken();
    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }
    return this.http.post(this.apiService.getBaseURL() + path, JSON.stringify(body), {
      headers, observe: 'response', responseType: 'blob',
    });
  }
}
