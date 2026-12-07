import { Observable, map } from 'rxjs';
import { RoomService } from '../../../shared/services/room.service';
import { BedsService } from '../../../shared/services/beds.service';

export interface RoomOption { id: string; roomNumber: string; floorName?: string; }
export interface BedOption { id: string; bedNumber: string; status?: string; }

interface ZesteListResponse<T> {
  success?: boolean;
  data?: { records?: T[] } | T[];
  responseObject?: T[];
}

/** zestecore list endpoints answer `data.records`, `data` or `responseObject`; normalise to an array. */
function records<T>(res: ZesteListResponse<T> | null | undefined): T[] {
  if (!res || res.success === false) return [];
  const d = res.data;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.records)) return d.records;
  return Array.isArray(res.responseObject) ? res.responseObject : [];
}

export function loadRoomOptions(roomService: RoomService): Observable<RoomOption[]> {
  return (roomService.getRooms(0, 500) as Observable<ZesteListResponse<RoomOption>>).pipe(
    map(res => records(res)
      .filter(r => !!r.id)
      .map(r => ({ id: r.id, roomNumber: r.roomNumber, floorName: r.floorName }))
      .sort((a, b) => String(a.roomNumber).localeCompare(String(b.roomNumber), undefined, { numeric: true }))),
  );
}

export function loadBedOptions(bedsService: BedsService, roomId: string): Observable<BedOption[]> {
  return (bedsService.searchBeds({ roomId, page: 0, size: 200 }) as Observable<ZesteListResponse<BedOption>>).pipe(
    map(res => records(res)
      .filter(b => !!b.id)
      .map(b => ({ id: b.id, bedNumber: b.bedNumber, status: b.status }))),
  );
}

export const SIDE_SHEET_CONFIG = (width = '700px') => {
  const isMobile = window.innerWidth < 768;
  return {
    width: isMobile ? '100vw' : width,
    maxWidth: '100vw',
    height: '100vh',
    position: { right: '0', top: '0' },
    panelClass: 'custom-dialog-container',
    hasBackdrop: true,
    backdropClass: 'cdk-overlay-dark-backdrop',
    disableClose: false,
    autoFocus: false,
  };
};
