/** Contract for /zestecore/promotions/*. All dates are local date-time strings (yyyy-MM-ddTHH:mm:ss, Asia/Kolkata). */
export type PromoSlot = 'TOP_STRIP' | 'BOTTOM_CARD' | 'APP_OPEN_POPUP' | 'HOME_FEED';
export type PromoMediaType = 'IMAGE' | 'VIDEO';
export type PromoCtaType = 'URL' | 'PHONE' | 'WHATSAPP' | 'APP' | 'NONE';
export type PromoStatusAction = 'PUBLISH' | 'PAUSE' | 'RESUME' | 'END' | 'ARCHIVE';

export interface PromoCreative {
  id?: string;
  slot: PromoSlot;
  type: PromoMediaType;
  mediaKey: string;
  posterKey?: string | null;
  altText: string;
  width?: number;
  height?: number;
  durationSec?: number;
  /** Returned by campaigns/get, for preview only. */
  mediaUrl?: string;
  posterUrl?: string;
}

/** Campaign shows only to users whose device location is inside this circle. */
export interface PromoGeoArea { label: string; lat: number; lng: number; radiusKm: number; }

export interface PromoCampaign {
  id?: string;
  partnerId?: string | null;
  title: string;
  sponsorName: string;
  sponsorLogoKey?: string | null;
  sponsorLogoUrl?: string;
  startAt: string;
  endAt: string;
  priority: number;
  weight: number;
  slots: PromoSlot[];
  creatives: PromoCreative[];
  cta: { type: PromoCtaType; value: string; label: string; fallbackUrl?: string | null };
  target: {
    audiences: string[];
    platforms: string[];
    clientIds: string[];
    excludeClientIds: string[];
    languages: string[];
    minAppVersion?: string | null;
    geoAreas?: PromoGeoArea[];
  };
  caps: { perUserPerDay: number; perUserTotal: number; totalImpressions: number };
  dismissible: boolean;
  status?: string;
  effectiveStatus?: string;
  impressions?: number;
  clicks?: number;
  /** Click-through rate as a percentage (2.5 means 2.5%). */
  ctr?: number;
}

export interface PromoPage {
  records: PromoCampaign[];
  totalCount: number;
  page: number;
  size: number;
}

export interface PromoListRequest { status?: string; q?: string; page: number; size: number; }
export interface PromoUploaded { key: string; contentType: string; sizeBytes: number; width?: number; height?: number; durationSec?: number; }

export const PROMO_SLOTS: { code: PromoSlot; label: string; ratio: string; video: boolean }[] = [
  { code: 'TOP_STRIP', label: 'Top strip', ratio: '6:1', video: false },
  { code: 'BOTTOM_CARD', label: 'Bottom card', ratio: '16:9', video: true },
  { code: 'APP_OPEN_POPUP', label: 'Pop-up when the app opens', ratio: '4:5', video: true },
  { code: 'HOME_FEED', label: 'Home carousel (swipe, top of home)', ratio: '16:9', video: true }
];

export const PROMO_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft', SCHEDULED: 'Scheduled', ACTIVE: 'Active', PAUSED: 'Paused', ENDED: 'Ended', ARCHIVED: 'Archived'
};

export interface PromoPartner {
  id?: string;
  name: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  website?: string;
  logoKey?: string | null;
  logoUrl?: string;
  notes?: string;
  /** Keys from /zestecore/files/upload; send the full list on every save (up to 10). */
  documents?: string[];
  active: boolean;
  campaignCount?: number;
}
export interface PromoPartnerPage { records: PromoPartner[]; totalCount: number; page: number; size: number; }

/** One banner space on one screen: every campaign and, when it is not shown, why (POST slots/inquiry). */
export interface PromoSlotCheck { code: string; name: string; maxItems: number; campaigns: { id: string; title: string; shows: boolean; reason: string | null }[]; }

export interface PromoSlotConfig {
  code: string;
  name: string;
  mount: 'OVERLAY' | 'INLINE';
  aspect: string;
  formats: string[];
  maxItems: number;
  enabled: boolean;
  routes: string[];
  /** IST, e.g. 2026-12-20T16:02:00; empty if never saved. */
  updatedBy?: string | null;
  updatedAt?: string | null;
  /** Titles of live campaigns that can show in this space. */
  liveCampaigns?: string[];
}

export interface PromoReportRequest { campaignId?: string; partnerId?: string; from: string; to: string; }
export interface PromoReport {
  totals: { impressions: number; clicks: number; ctr: number; uniqueUsers: number; dismissals: number; videoStarts: number; videoCompletions: number };
  byDay: { day: string; impressions: number; clicks: number; dismissals: number }[];
  bySlot: { slot: string; impressions: number; clicks: number; ctr: number }[];
  byCampaign: { campaignId: string; title: string; sponsorName: string; impressions: number; clicks: number; ctr: number; uniqueUsers: number }[];
}
export interface PromoReportSend {
  id: string; campaignId?: string; campaignTitle?: string; partnerId?: string; partnerName?: string; recipients: string[]; sendAt: string;
  status: 'PENDING' | 'SENT' | 'FAILED' | 'CANCELLED'; lastMessage?: string; sentAt?: string;
}
export interface PromoCsv { filename: string; csv: string; }
