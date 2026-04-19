import { ApiResponse, ApiPagingResponse } from '../../common-library/models/api-response.model';

export interface PaymentItem {
  id: string;
  amount: number;
  childClientId: string;
  clientId: string;
  createdAt: string | Date;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  initiatedBy: string;
  ledgerId: string;
  paymentChannel: string;
  paymentMode: string;
  referenceNumber: string;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  tenantId: string;
  tenantName: string | null;
}

export type PaymentResponse = ApiResponse<ApiPagingResponse<PaymentItem>>;
export type SinglePaymentResponse = ApiResponse<PaymentItem>;
