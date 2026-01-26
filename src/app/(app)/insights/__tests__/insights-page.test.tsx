import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import InsightsPage from "../page";

// Mock dependencies
vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

vi.mock("@/lib/fetch-utils", () => ({
  fetchWithTimeout: vi.fn(),
  isAbortError: vi.fn((error) => error?.name === "AbortError"),
}));

// Mock components that may have complex dependencies
vi.mock("@/components/insights/insight-card", () => ({
  InsightCard: ({ insight }: { insight: { title: string } }) => (
    <div data-testid="insight-card">{insight.title}</div>
  ),
}));

vi.mock("@/components/transactions/transaction-form", () => ({
  TransactionForm: () => <div data-testid="transaction-form" />,
}));

vi.mock("@/components/ui/delete-confirm-dialog", () => ({
  DeleteConfirmDialog: () => <div data-testid="delete-dialog" />,
}));

describe("InsightsPage error handling", () => {
  let mockFetchWithTimeout: ReturnType<typeof vi.fn>;
  let mockToast: { error: ReturnType<typeof vi.fn> };
  let originalLocation: Location;

  beforeEach(async () => {
    const fetchUtils = await import("@/lib/fetch-utils");
    mockFetchWithTimeout = fetchUtils.fetchWithTimeout as ReturnType<typeof vi.fn>;

    const sonner = await import("sonner");
    mockToast = sonner.toast as { error: ReturnType<typeof vi.fn> };

    // Mock window.location
    originalLocation = window.location;
    Object.defineProperty(window, "location", {
      value: { href: "" },
      writable: true,
    });

    vi.clearAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      value: originalLocation,
      writable: true,
    });
  });

  it("redirects to signin on 401 response", async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ error: "Unauthorized" }),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(window.location.href).toBe("/auth/signin");
    });
  });

  it("logs error and throws on 404 response", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: () => Promise.resolve({ error: "User not found" }),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith("User not found in database");
    });

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("User not found");
    });

    consoleSpy.mockRestore();
  });

  it("shows error toast on generic API failure", async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: () => Promise.resolve({ error: "Internal server error" }),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Internal server error");
    });
  });

  it("shows default error message when no error details provided", async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: () => Promise.resolve({}),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Failed to load insights");
    });
  });

  it("handles JSON parse failure gracefully", async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: false,
      status: 500,
      json: () => Promise.reject(new Error("Invalid JSON")),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(mockToast.error).toHaveBeenCalledWith("Failed to load insights");
    });
  });

  it("silently ignores abort errors", async () => {
    const abortError = new Error("Aborted");
    abortError.name = "AbortError";

    mockFetchWithTimeout.mockRejectedValueOnce(abortError);

    render(<InsightsPage />);

    // Wait a bit to ensure error handling runs
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Toast should not be called for abort errors
    expect(mockToast.error).not.toHaveBeenCalled();
  });

  it("displays insights when fetch succeeds", async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          insights: [
            {
              id: "1",
              type: "spending_spike",
              title: "High spending detected",
              priority: "high",
              supportingTransactionIds: [],
            },
          ],
        }),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(screen.getByTestId("insight-card")).toBeInTheDocument();
    });
  });

  it("shows empty state when no insights returned", async () => {
    mockFetchWithTimeout.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ insights: [] }),
    });

    render(<InsightsPage />);

    await waitFor(() => {
      expect(screen.getByText("No insights yet")).toBeInTheDocument();
    });
  });
});
