import { useCallback, useEffect, useRef, useState } from "react";
import { getDateRanges } from "@/lib/format";
import { fetchWithTimeout, isAbortError } from "@/lib/fetch-utils";
import type { Summary, Transaction } from "@/types";
import type { CategoryData } from "@/components/dashboard/category-breakdown-chart";

export interface ReceiptStats {
  receipts: { total: number; processed: number; pending: number; failed: number };
  tax: { totalPaid: string; totalSpent: string; transactionCount: number };
  deductions: { total: string; count: number };
  categories: CategoryData[];
  avgConfidence: number | null;
}

export interface DashboardData {
  summary: Summary | null;
  transactions: Transaction[];
  receiptStats: ReceiptStats | null;
}

const DEFAULT_DASHBOARD_DATA: DashboardData = {
  summary: null,
  transactions: [],
  receiptStats: null,
};

const DASHBOARD_FETCH_TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = 60_000; // 1 minute cache for navigation performance

interface CacheEntry {
  data: DashboardData;
  timestamp: number;
}

export function useDashboardData() {
  const [data, setData] = useState<DashboardData>(DEFAULT_DASHBOARD_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const cacheRef = useRef<CacheEntry | null>(null);
  const dataRef = useRef<DashboardData>(DEFAULT_DASHBOARD_DATA);

  // Sync ref with state to avoid stale closures in useCallback
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const fetchDashboardData = useCallback(async (isInitial: boolean) => {
    // Abort any in-flight request before starting a new one
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Return cached data immediately if fresh (stale-while-revalidate pattern)
    const cachedEntry = cacheRef.current;
    if (cachedEntry && Date.now() - cachedEntry.timestamp < CACHE_TTL_MS) {
      setData(cachedEntry.data);
      if (isInitial) setLoading(false);
      // Still fetch fresh data in background, but don't show loading state
      isInitial = false;
    }

    if (isInitial) setLoading(true);
    setError(null);

    try {
      await fetchWithTimeout("/api/recurring/generate", {
        method: "POST",
        signal: controller.signal,
        timeoutMs: 5000,
      }).catch(() => {});

      const { thisYear } = getDateRanges();
      const [summaryRes, transactionsRes, receiptStatsRes] = await Promise.all([
        fetchWithTimeout(`/api/summary?from=${thisYear.from}&to=${thisYear.to}`, {
          signal: controller.signal,
          timeoutMs: DASHBOARD_FETCH_TIMEOUT_MS,
        }),
        fetchWithTimeout(`/api/transactions?limit=5`, {
          signal: controller.signal,
          timeoutMs: DASHBOARD_FETCH_TIMEOUT_MS,
        }),
        fetchWithTimeout("/api/receipts/stats", {
          signal: controller.signal,
          timeoutMs: DASHBOARD_FETCH_TIMEOUT_MS,
        }),
      ]);

      const summaryData = summaryRes.ok ? await summaryRes.json() : undefined;
      const transactionsData = transactionsRes.ok ? await transactionsRes.json() : undefined;
      const receiptStatsData = receiptStatsRes.ok ? await receiptStatsRes.json() : undefined;

      if (!summaryRes.ok || !transactionsRes.ok || !receiptStatsRes.ok) {
        setError("Failed to load dashboard data");
      }

      const newData: DashboardData = {
        summary: summaryData ?? dataRef.current.summary,
        transactions: transactionsData?.transactions ?? dataRef.current.transactions,
        receiptStats: receiptStatsData ?? dataRef.current.receiptStats,
      };

      // Update cache with fresh data
      cacheRef.current = { data: newData, timestamp: Date.now() };
      setData(newData);
    } catch (err) {
      // Silently ignore abort errors (user navigated away or component unmounted)
      if (isAbortError(err)) {
        return;
      }
      console.error("Error fetching dashboard data:", err);
      setError("Failed to load dashboard data");
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(true);

    // Cleanup: abort any in-flight request on unmount
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchDashboardData]);

  const refresh = useCallback(() => fetchDashboardData(false), [fetchDashboardData]);

  return { data, loading, error, refresh };
}
