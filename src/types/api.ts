/**
 * Centralized API Response Types
 * Standardized wrappers for API responses across the application.
 */

/**
 * String-based money type for precision safety.
 * Avoids floating-point precision issues with JavaScript numbers.
 * Example: "123.45", "1000.00", "-50.99"
 */
export type Money = string;

/**
 * Generic success response wrapper.
 * Use for single-item responses (e.g., GET /api/transactions/:id).
 */
export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

/**
 * Standardized error response.
 * All API errors should conform to this structure.
 */
export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

/**
 * Pagination metadata for list responses.
 */
export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Paginated response wrapper for list endpoints.
 * Use for endpoints that return arrays with pagination.
 */
export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

/**
 * Cursor-based pagination metadata.
 * Alternative to offset-based pagination for large datasets.
 */
export interface CursorPaginationMeta {
  nextCursor: string | null;
  hasMore: boolean;
}

/**
 * Cursor-paginated response wrapper.
 * Use for endpoints using cursor-based pagination (e.g., receipts inbox).
 */
export interface CursorPaginatedResponse<T> {
  items: T[];
  pagination: CursorPaginationMeta;
}

/**
 * Result type for service layer operations.
 * Discriminated union for success/failure handling.
 */
export type ServiceResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code: string };

/**
 * Common API error codes.
 * Use these constants for consistent error handling.
 */
export const API_ERROR_CODES = {
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CONFLICT: "CONFLICT",
  RATE_LIMITED: "RATE_LIMITED",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];

/**
 * Type guard to check if a response is an ApiError.
 */
export function isApiError(response: unknown): response is ApiError {
  return (
    typeof response === "object" &&
    response !== null &&
    "error" in response &&
    typeof (response as ApiError).error === "object" &&
    "code" in (response as ApiError).error &&
    "message" in (response as ApiError).error
  );
}

/**
 * Helper to create a standardized error response.
 */
export function createApiError(
  code: string,
  message: string,
  details?: unknown
): ApiError {
  return {
    error: {
      code,
      message,
      ...(details !== undefined && { details }),
    },
  };
}

/**
 * Helper to create a standardized success response.
 */
export function createApiResponse<T>(
  data: T,
  meta?: Record<string, unknown>
): ApiResponse<T> {
  return {
    data,
    ...(meta !== undefined && { meta }),
  };
}

/**
 * Helper to create a paginated response.
 */
export function createPaginatedResponse<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number
): PaginatedResponse<T> {
  return {
    items,
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}
