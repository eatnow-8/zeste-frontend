/** Models for global search and the audit trail (zestecore /search/* and /audit/*). */

export type SearchEntityType = 'resident' | 'room' | 'complaint' | 'payment' | 'staff' | 'hostel';

export const SEARCH_ENTITY_TYPES: readonly SearchEntityType[] = ['resident', 'room', 'complaint', 'payment', 'staff', 'hostel'];

/** Server limits. */
export const SEARCH_MAX_PAGE_SIZE = 50;
export const SEARCH_MAX_DEPTH = 5000;
export const SEARCH_MAX_QUERY_LENGTH = 100;
export const AUDIT_MAX_PAGE_SIZE = 100;

export interface GlobalSearchRequest {
  query: string;
  types?: SearchEntityType[];
  page: number;
  size: number;
}

export interface GlobalSearchItem {
  type: SearchEntityType | string;
  entityId: string;
  title: string;
  subtitle: string | null;
  ref: string | null;
  status: string | null;
  childClientId: string | null;
}

export interface GlobalSearchResult {
  total: number;
  page: number;
  items: GlobalSearchItem[];
}

export type AuditRange = 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS';

/** Body of audit all / summary / download. Every field is optional; plain dates (yyyy-MM-dd) mean the whole day in IST. */
export interface AuditFilters {
  range?: AuditRange;
  from?: string;
  to?: string;
  q?: string;
  result?: 'SUCCESS' | 'FAILED';
  module?: string;
  actor?: string;
  action?: string;
  entityId?: string;
  page?: number;
  size?: number;
}

/** One audit row, ready to show: the backend writes title and description. */
export interface AuditRecord {
  eventId: string;
  occurredAt: string;
  title?: string;
  description?: string;
  module?: string;
  result?: 'SUCCESS' | 'FAILED' | string;
  status?: number;
  actor?: string;
  actorRole?: string;
  device?: string;
  ipAddress?: string;
  entityId?: string;
  // technical view
  action?: string;
  entity?: string;
  outcome?: string;
  method?: string;
  path?: string;
  source?: string;
  ip?: string;
  clientIp?: string;
  userAgent?: string;
  clientId?: string;
  childClientId?: string;
  summary?: string;
}

export interface AuditDetail extends AuditRecord {
  related?: AuditRecord[];
}

export interface AuditListResult {
  total: number;
  page: number;
  size: number;
  items: AuditRecord[];
}

export interface AuditOption {
  value: string;
  label: string;
}

export interface AuditSummary {
  total: number;
  successful: number;
  failed: number;
  options: {
    people: string[];
    modules: AuditOption[];
    actions: AuditOption[];
    results: AuditOption[];
    ranges: AuditOption[];
  };
}

export interface CommonResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  status?: number;
}
