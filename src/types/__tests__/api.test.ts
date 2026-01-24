// @vitest-environment node

import { describe, expect, it } from "vitest";
import {
  isApiError,
  createApiError,
  createApiResponse,
  createPaginatedResponse,
  API_ERROR_CODES,
  type ApiError,
  type ApiResponse,
  type PaginatedResponse,
  type Money,
} from "../api";

describe("API Types", () => {
  describe("Money type", () => {
    it("should accept string values", () => {
      const amount: Money = "123.45";
      expect(amount).toBe("123.45");
    });

    it("should work with negative amounts", () => {
      const amount: Money = "-50.00";
      expect(amount).toBe("-50.00");
    });
  });

  describe("isApiError", () => {
    it("should return true for valid ApiError objects", () => {
      const error: ApiError = {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
        },
      };
      expect(isApiError(error)).toBe(true);
    });

    it("should return true for ApiError with details", () => {
      const error = {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
          details: { field: "email", reason: "Invalid format" },
        },
      };
      expect(isApiError(error)).toBe(true);
    });

    it("should return false for null", () => {
      expect(isApiError(null)).toBe(false);
    });

    it("should return false for undefined", () => {
      expect(isApiError(undefined)).toBe(false);
    });

    it("should return false for non-object values", () => {
      expect(isApiError("error")).toBe(false);
      expect(isApiError(123)).toBe(false);
      expect(isApiError(true)).toBe(false);
    });

    it("should return false for objects without error property", () => {
      expect(isApiError({ data: "test" })).toBe(false);
    });

    it("should return false for objects with non-object error property", () => {
      expect(isApiError({ error: "string error" })).toBe(false);
    });

    it("should return false for error objects missing code", () => {
      expect(isApiError({ error: { message: "test" } })).toBe(false);
    });

    it("should return false for error objects missing message", () => {
      expect(isApiError({ error: { code: "TEST" } })).toBe(false);
    });
  });

  describe("createApiError", () => {
    it("should create a valid ApiError without details", () => {
      const error = createApiError("NOT_FOUND", "Resource not found");
      expect(error).toEqual({
        error: {
          code: "NOT_FOUND",
          message: "Resource not found",
        },
      });
    });

    it("should create a valid ApiError with details", () => {
      const error = createApiError("VALIDATION_ERROR", "Invalid input", {
        field: "email",
        reason: "Must be a valid email address",
      });
      expect(error).toEqual({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
          details: {
            field: "email",
            reason: "Must be a valid email address",
          },
        },
      });
    });

    it("should pass isApiError check", () => {
      const error = createApiError("UNAUTHORIZED", "Not authenticated");
      expect(isApiError(error)).toBe(true);
    });
  });

  describe("createApiResponse", () => {
    it("should create a valid ApiResponse without meta", () => {
      const response = createApiResponse({ id: "123", name: "Test" });
      expect(response).toEqual({
        data: { id: "123", name: "Test" },
      });
    });

    it("should create a valid ApiResponse with meta", () => {
      const response = createApiResponse(
        { id: "123", name: "Test" },
        { requestId: "req-456", timestamp: "2024-01-01T00:00:00Z" }
      );
      expect(response).toEqual({
        data: { id: "123", name: "Test" },
        meta: { requestId: "req-456", timestamp: "2024-01-01T00:00:00Z" },
      });
    });

    it("should work with primitive types", () => {
      const response = createApiResponse("success");
      expect(response).toEqual({ data: "success" });
    });

    it("should work with arrays", () => {
      const response = createApiResponse([1, 2, 3]);
      expect(response).toEqual({ data: [1, 2, 3] });
    });
  });

  describe("createPaginatedResponse", () => {
    it("should create a valid PaginatedResponse", () => {
      const items = [
        { id: "1", name: "Item 1" },
        { id: "2", name: "Item 2" },
      ];
      const response = createPaginatedResponse(items, 100, 1, 10);
      expect(response).toEqual({
        items,
        pagination: {
          total: 100,
          page: 1,
          pageSize: 10,
          totalPages: 10,
        },
      });
    });

    it("should calculate totalPages correctly with remainder", () => {
      const response = createPaginatedResponse([], 25, 1, 10);
      expect(response.pagination.totalPages).toBe(3);
    });

    it("should handle zero total", () => {
      const response = createPaginatedResponse([], 0, 1, 10);
      expect(response.pagination.totalPages).toBe(0);
    });

    it("should handle single page", () => {
      const items = [{ id: "1" }];
      const response = createPaginatedResponse(items, 1, 1, 10);
      expect(response.pagination.totalPages).toBe(1);
    });
  });

  describe("API_ERROR_CODES", () => {
    it("should have all expected error codes", () => {
      expect(API_ERROR_CODES.UNAUTHORIZED).toBe("UNAUTHORIZED");
      expect(API_ERROR_CODES.FORBIDDEN).toBe("FORBIDDEN");
      expect(API_ERROR_CODES.NOT_FOUND).toBe("NOT_FOUND");
      expect(API_ERROR_CODES.VALIDATION_ERROR).toBe("VALIDATION_ERROR");
      expect(API_ERROR_CODES.CONFLICT).toBe("CONFLICT");
      expect(API_ERROR_CODES.RATE_LIMITED).toBe("RATE_LIMITED");
      expect(API_ERROR_CODES.INTERNAL_ERROR).toBe("INTERNAL_ERROR");
    });
  });

  describe("Type definitions", () => {
    it("ApiResponse should allow generic data types", () => {
      interface User {
        id: string;
        email: string;
      }
      const response: ApiResponse<User> = {
        data: { id: "123", email: "test@example.com" },
      };
      expect(response.data.id).toBe("123");
    });

    it("PaginatedResponse should allow generic item types", () => {
      interface Transaction {
        id: string;
        amount: Money;
      }
      const response: PaginatedResponse<Transaction> = {
        items: [{ id: "1", amount: "100.00" }],
        pagination: {
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      };
      expect(response.items[0].amount).toBe("100.00");
    });
  });
});
