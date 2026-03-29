/**
 * Standard API Response Wrapper
 * Used for single object responses
 */
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  errorCode?: string;
  timestamp?: string;
}

/**
 * Paginated API Response Wrapper
 * Used for list/search responses with pagination metadata
 */
export interface ApiPagingResponse<T = any> {
  success: boolean;
  message: string;
  data: {
    records: T[];
    totalCount: number;
    pageNumber?: number;
    pageSize?: number;
    totalPages?: number;
    isLastPage?: boolean;
  };
  timestamp?: string;
}

/**
 * Dropdown/List Item Interface
 * Standardized structure for simple selection lists
 */
export interface ListItem {
  id: string | number;
  name: string;
  code?: string;
  description?: string;
  active?: boolean;
}
