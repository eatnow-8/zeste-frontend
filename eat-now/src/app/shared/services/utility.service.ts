import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../common-library/services/api.service';
import { ApiResponse } from '../../common-library/models/api-response.model';
import { APIPath } from '../../common-library/api-enum';

export type UtilityType = 'ELECTRICITY' | 'WATER' | 'COMBINED';

/** How a meter's bill is shared among the people in its rooms. */
export type SplitMode = 'EQUAL' | 'DAYS' | 'CUSTOM';

/** A person on a meter's rooms for the month; days = days in the room that month. */
export interface MeterMember {
  id: string;
  name: string;
  roomNumber?: string | null;
  days: number;
  active: boolean;
  /** What they were billed, once the reading is saved. */
  share: number | null;
}

/** A meter and the rooms it serves (zestecore UtilityBillingServiceImpl.meters). A room is on one active meter per type. */
export interface Meter {
  id: string;
  name: string;
  /** The number printed on the physical meter. */
  meterNumber?: string | null;
  /** Reading the day the meter was set up. */
  openingReading?: number | null;
  roomIds: string[];
  roomNumbers: string[];
  residents: number;
  ratePerUnit: number | null;
  active: boolean;
}

export interface MeterForm {
  id?: string;
  type: UtilityType;
  name: string;
  meterNumber?: string | null;
  openingReading?: number | null;
  roomIds: string[];
  ratePerUnit?: number | null;
  active?: boolean;
}

/** One meter on the monthly sheet (zestecore UtilityBillingServiceImpl.sheet). */
export interface MeterRow {
  meterId: string;
  name: string;
  meterNumber?: string | null;
  roomNumbers: string[];
  residents: number;
  /** Someone moved in or out this month (so the split defaults to by days). */
  partMonth?: boolean;
  splitMode: SplitMode;
  members: MeterMember[];
  saved: boolean;
  previousReading: number | null;
  currentReading: number | null;
  ratePerUnit: number | null;
  unitsUsed: number | null;
  amount: number | null;
  /** Residents with no bill for the month yet, so not charged. */
  skipped: number;
}

/** Rooms that have residents but no meter, so nobody there is billed. */
export interface MeterSheet {
  rows: MeterRow[];
  unmetered: { roomNumber: string; residents: number }[];
}

export interface MeterEntry {
  meterId: string;
  previousReading?: number | null;
  currentReading: number;
  ratePerUnit: number;
  /** The meter was replaced: previousReading is the new meter's starting reading. */
  meterReset?: boolean;
  splitMode?: SplitMode;
  /** CUSTOM only: person id -> rupees, adding up to the bill. */
  shares?: Record<string, number>;
}

/** A saved meter bill (zestecore UtilityBillingServiceImpl.bills). */
export interface RoomBill {
  id: string;
  meterId: string;
  meterName: string;
  roomNumber: string;
  unitsUsed: number;
  amount: number;
  sentAt?: string | null;
  sendOn?: string | null;
  skipped: number;
  shares: { tenantName: string; roomNumber?: string | null; amount: number; due?: number | null }[];
}

/** One of the resident's own bills (zestecore UtilityBillingServiceImpl.myBills): the reading behind it and what is left to pay. */
export interface MyUtilityBill {
  type: UtilityType;
  month: string;
  meterName: string;
  roomNumber: string;
  previousReading: number;
  currentReading: number;
  unitsUsed: number;
  ratePerUnit: number;
  roomAmount: number;
  residents: number;
  splitMode?: SplitMode;
  myShare: number;
  sentAt: string;
  ledgerId: string;
  status: string;
  paidAmount: number;
  dueAmount: number;
}

@Injectable({ providedIn: 'root' })
export class UtilityService {
  private readonly api = inject(ApiService);

  sheet(month: string, type: UtilityType): Observable<ApiResponse<MeterSheet>> {
    return this.api.doPost<ApiResponse<MeterSheet>>(APIPath.ZESTE_UTILITIES_LIST, { requestObject: { month, type } });
  }

  bills(month: string, type: UtilityType): Observable<ApiResponse<RoomBill[]>> {
    return this.api.doPost<ApiResponse<RoomBill[]>>(APIPath.ZESTE_UTILITIES_BILLS, { requestObject: { month, type } });
  }

  /** No meterIds = every meter. A future sendOn schedules the send instead of sending now. */
  send(month: string, type: UtilityType, meterIds: string[], sendOn?: string): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_UTILITIES_SEND,
      { requestObject: { month, type, meterIds, ...(sendOn ? { sendOn } : {}) } });
  }

  save(month: string, type: UtilityType, entries: MeterEntry[]): Observable<ApiResponse<{ meterName: string; skipped: number }[]>> {
    return this.api.doPost<ApiResponse<{ meterName: string; skipped: number }[]>>(
      APIPath.ZESTE_UTILITIES_SAVE, { requestObject: { month, type, entries } });
  }

  /** The signed-in resident's bills; silent because the screen simply shows nothing when the module is off. */
  myBills(): Observable<ApiResponse<MyUtilityBill[]>> {
    return this.api.doPost<ApiResponse<MyUtilityBill[]>>(APIPath.ZESTE_UTILITIES_MY, { requestObject: {} }, true);
  }

  meters(type: UtilityType): Observable<ApiResponse<Meter[]>> {
    return this.api.doPost<ApiResponse<Meter[]>>(APIPath.ZESTE_UTILITIES_METERS, { requestObject: { type } });
  }

  saveMeter(meter: MeterForm): Observable<ApiResponse<Meter>> {
    return this.api.doPost<ApiResponse<Meter>>(APIPath.ZESTE_UTILITIES_METERS_SAVE, { requestObject: meter });
  }

  deleteMeter(id: string): Observable<ApiResponse<null>> {
    return this.api.doPost<ApiResponse<null>>(APIPath.ZESTE_UTILITIES_METERS_DELETE, { requestObject: { id } });
  }

  /** One meter per room for every room that is not on a meter yet. */
  generateMeters(type: UtilityType): Observable<ApiResponse<number>> {
    return this.api.doPost<ApiResponse<number>>(APIPath.ZESTE_UTILITIES_METERS_GENERATE, { requestObject: { type } });
  }
}
