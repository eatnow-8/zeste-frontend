import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { APIPath } from '../../common-library/api-enum';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { ApiService } from '../../common-library/services/api.service';

export interface AcknowledgementSection {
  heading: string;
  body: string;
}

export interface AcknowledgementContent {
  title: string;
  subtitle: string;
  declaration: string;
  sections: AcknowledgementSection[];
}

/** One published version. publishedAt is missing on the built-in first version. */
export interface Acknowledgement extends AcknowledgementContent {
  version: number;
  publishedAt?: string;
  publishedBy?: string;
}

@Injectable({ providedIn: 'root' })
export class AcknowledgementService {
  private readonly api = inject(ApiService);

  current(): Observable<ApiResponse<Acknowledgement>> {
    return this.api.doPost<ApiResponse<Acknowledgement>>(APIPath.ACKNOWLEDGEMENT_GET, { requestObject: {} });
  }

  /** Newest first. Platform only. */
  versions(): Observable<ApiResponse<Acknowledgement[]>> {
    return this.api.doPost<ApiResponse<Acknowledgement[]>>(APIPath.ACKNOWLEDGEMENT_ALL, { requestObject: {} });
  }

  publish(content: AcknowledgementContent, baseVersion: number): Observable<ApiResponse<Acknowledgement>> {
    return this.api.doPost<ApiResponse<Acknowledgement>>(APIPath.ACKNOWLEDGEMENT_SAVE, {
      requestObject: { ...content, baseVersion }
    });
  }
}
