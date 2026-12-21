import { PaymentItem } from '../../features/finance/finance.model';

/** One deduction taken from the security deposit at move-out (rupees). */
export interface DepositDeduction {
  reason: string;
  amount: number;
}

/** Security deposit ledger (TenantFeeLedger with ledgerType DEPOSIT) as returned by zestecore. */
export interface DepositLedger {
  id: string;
  tenantId: string;
  clientId?: string;
  childClientId?: string;
  dueDate?: string | null;
  oldDueAmount?: number | null;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  ledgerType?: string | null;
  /** The backend may echo deductions back as objects or as plain text lines. */
  deductions?: Array<DepositDeduction | string> | null;
  settledAt?: string | null;
  settledBy?: string | null;
  settlementNote?: string | null;
  appliedTxnIds?: string[] | null;
}

/** Answer of POST /deposits/get: {ledger, heldAmount, payments}. */
export interface DepositInfo {
  ledger: DepositLedger | null;
  /** Amount currently held (paid in and not yet refunded), in rupees. */
  heldAmount: number;
  payments: PaymentItem[];
}

/** Body of POST /deposits/settle. */
export interface DepositSettleRequest {
  tenantId: string;
  deductions: DepositDeduction[];
  note?: string;
  /** Staff confirm that unpaid rent is waived (the server refuses to settle over unpaid rent otherwise). */
  waiveDues?: boolean;
}
