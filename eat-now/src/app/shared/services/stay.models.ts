/** zestecore /stays/* and /reservations/* shapes (dates are ISO yyyy-MM-dd). */

export interface CheckoutRow {
  /** A short guest (billed per night). */
  guest?: boolean;
  tenantId: string;
  fullName: string;
  phone?: string;
  floorName?: string;
  roomNumber?: string;
  bedNumber: number;
  bedId?: string;
  checkInDate?: string;
  expectedCheckOutDate: string;
  noticeGivenOn?: string;
  reason?: string;
  noticePeriodDays?: number;
  lockInMonths?: number;
  shortNotice: boolean;
  withinLockIn: boolean;
  overdue: boolean;
  reservedFor?: string;
  reservedFrom?: string;
}

export interface BedStay {
  bedId: string;
  roomId?: string;
  roomNumber?: string;
  bedNumber: number;
  status: string;
  tenantId?: string;
  tenantName?: string;
  expectedCheckOutDate?: string;
  availableFrom?: string;
  reservable: boolean;
  reservationId?: string;
  reservedFor?: string;
  reservedFrom?: string;
  holdUntil?: string;
  advanceAmount: number;
  /** Billed to short guests on this bed so far. */
  guestRent?: number;
  /** Price of one night for a guest arriving today. */
  nightlyRate?: number;
}

export type ReservationStatus = 'WAITING' | 'ACTIVE' | 'CHECKED_IN' | 'CANCELLED' | 'EXPIRED';
export type AdvanceOutcome = 'HELD' | 'ADJUSTED' | 'REFUNDED' | 'FORFEITED';
export type ReservationCloseOutcome = 'CHECKED_IN' | 'CANCELLED_REFUND' | 'CANCELLED_FORFEIT';

export interface BedReservation {
  id: string;
  /** Missing while the booking waits for a bed. */
  bedId?: string;
  roomNumber?: string;
  bedNumber: number;
  fullName: string;
  phone: string;
  email?: string;
  reservedFrom: string;
  holdUntil: string;
  advanceAmount: number;
  advanceMode?: string;
  advanceReceivedOn?: string;
  status: ReservationStatus;
  advanceOutcome?: AdvanceOutcome;
  notes?: string;
}

export interface GuestCheckInRequest {
  bedId: string;
  fullName: string;
  phone: string;
  gender: string;
  idProofType: string;
  idProofNumber: string;
  checkOutDate: string;
}

/** A guest bill to collect money on. */
export interface GuestBill {
  tenantId?: string;
  ledgerId?: string;
  amount?: number;
}

export interface ReserveBedRequest {
  /** Leave out to book before a bed is known. */
  bedId?: string;
  fullName: string;
  phone: string;
  email?: string;
  reservedFrom: string;
  holdUntil?: string;
  advanceAmount?: number;
  advanceMode?: string;
  notes?: string;
}

export interface CheckoutPlanResult {
  tenantId: string;
  expectedCheckOutDate: string;
  noticeGivenOn: string;
  shortNotice: boolean;
  withinLockIn: boolean;
}

export interface Paged<T> {
  records: T[];
  totalCount: number;
  page: number;
  size: number;
}
