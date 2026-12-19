/** Models for global search and the audit trail (zestecore /search/* and /audit/*). */

export type SearchEntityType = 'resident' | 'room' | 'complaint' | 'payment';

export const SEARCH_ENTITY_TYPES: readonly SearchEntityType[] = ['resident', 'room', 'complaint', 'payment'];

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

export type AuditOutcome = 'SUCCESS' | 'FAILURE' | 'DENIED';

export interface AuditSearchFilters {
  actor?: string;
  action?: string;
  entity?: string;
  entityId?: string;
  outcome?: AuditOutcome;
  source?: string;
  /** ISO-8601 with Z. */
  from?: string;
  /** ISO-8601 with Z. */
  to?: string;
  page: number;
  size: number;
}

/** One audit row. The spec example is `{}`, so every field is optional. */
export interface AuditRecord {
  id?: string;
  timestamp?: string;
  time?: string;
  createdAt?: string;
  actor?: string;
  action?: string;
  entity?: string;
  entityId?: string;
  outcome?: AuditOutcome | string;
  source?: string;
  ip?: string;
  ipAddress?: string;
  details?: unknown;
  [key: string]: unknown;
}

export interface AuditSearchResult {
  records: AuditRecord[];
  totalCount: number;
  page: number;
  size: number;
}

export interface CommonResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  status?: number;
}
