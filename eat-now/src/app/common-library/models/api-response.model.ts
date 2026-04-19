export interface ApiResponse<T> {
  success: boolean;
  message: string | null;
  data: T;
  statusCode?: number;
  status?: string | number;
}

export interface ApiPagingResponse<T> {
  records: T[];
  totalCount: number;
  page?: number;
  size?: number;
}
