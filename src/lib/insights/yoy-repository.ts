/**
 * Repository for fetching historical transaction data for YoY comparisons
 */

import { prisma } from "@/lib/prisma";
import type { TransactionType } from "@prisma/client";

export type YearlyMetrics = {
  year: number;
  /** Total spending (SALES_TAX, OTHER transaction types) */
  totalSpending: number;
  /** Total tax paid (taxAmount from all transactions) */
  totalTaxPaid: number;
  /** Total income (INCOME transaction type) */
  totalIncome: number;
  /** Count of transactions */
  transactionCount: number;
  /** Spending by category */
  byCategory: Map<string, number>;
  /** Spending by type */
  byType: Map<TransactionType, number>;
  /** Deductible amount */
  totalDeductible: number;
};

export type YoYComparison = {
  currentYear: YearlyMetrics;
  previousYear: YearlyMetrics;
  deltaPercent: {
    spending: number;
    taxPaid: number;
    income: number;
    deductible: number;
  };
  /** Period being compared (e.g., "Jan 1 - Mar 15") */
  comparisonPeriod: string;
};

export type SeasonalPattern = {
  month: number;
  avgSpending: number;
  avgTax: number;
  yearsOfData: number;
};

/**
 * Creates a YoY repository for a specific user
 */
export function createYoYRepository() {
  return {
    /**
     * Fetches metrics for a specific year, optionally limited to a date range within the year
     */
    async getYearlyMetrics(
      userId: string,
      year: number,
      endDate?: Date
    ): Promise<YearlyMetrics> {
      const startOfYear = new Date(year, 0, 1);
      const endOfPeriod = endDate
        ? new Date(Math.min(endDate.getTime(), new Date(year, 11, 31, 23, 59, 59).getTime()))
        : new Date(year, 11, 31, 23, 59, 59);

      // Adjust end date to be within the same year
      const adjustedEndDate = new Date(
        year,
        endOfPeriod.getMonth(),
        endOfPeriod.getDate(),
        23, 59, 59
      );

      const transactions = await prisma.transaction.findMany({
        where: {
          userId,
          date: {
            gte: startOfYear,
            lte: adjustedEndDate,
          },
        },
        select: {
          type: true,
          totalAmount: true,
          taxAmount: true,
          categoryCode: true,
          isDeductible: true,
        },
      });

      const byCategory = new Map<string, number>();
      const byType = new Map<TransactionType, number>();
      let totalSpending = 0;
      let totalTaxPaid = 0;
      let totalIncome = 0;
      let totalDeductible = 0;

      for (const tx of transactions) {
        const amount = Number(tx.totalAmount);
        const taxAmount = Number(tx.taxAmount);

        if (tx.type === "INCOME") {
          totalIncome += amount;
        } else {
          totalSpending += amount;
        }

        totalTaxPaid += taxAmount;

        if (tx.isDeductible) {
          totalDeductible += amount;
        }

        // Category breakdown (excluding income)
        if (tx.categoryCode && tx.type !== "INCOME") {
          byCategory.set(
            tx.categoryCode,
            (byCategory.get(tx.categoryCode) ?? 0) + amount
          );
        }

        // Type breakdown
        byType.set(tx.type, (byType.get(tx.type) ?? 0) + amount);
      }

      return {
        year,
        totalSpending,
        totalTaxPaid,
        totalIncome,
        transactionCount: transactions.length,
        byCategory,
        byType,
        totalDeductible,
      };
    },

    /**
     * Compares the current year to a previous year, using the same calendar period
     */
    async getYoYComparison(
      userId: string,
      currentYear: number,
      yearsBack: number = 1
    ): Promise<YoYComparison | null> {
      const today = new Date();
      const previousYear = currentYear - yearsBack;

      // Use today's date as the end of the comparison period
      // This ensures we compare "Jan 1 - today" for both years
      const comparisonEndDate = new Date(
        currentYear,
        today.getMonth(),
        today.getDate()
      );

      const [currentMetrics, previousMetrics] = await Promise.all([
        this.getYearlyMetrics(userId, currentYear, comparisonEndDate),
        this.getYearlyMetrics(userId, previousYear, comparisonEndDate),
      ]);

      // Need at least some data in both years to compare
      if (currentMetrics.transactionCount === 0 || previousMetrics.transactionCount === 0) {
        return null;
      }

      const calculateDelta = (current: number, previous: number): number => {
        if (previous === 0) return current > 0 ? 1 : 0;
        return (current - previous) / previous;
      };

      const periodStart = "Jan 1";
      const periodEnd = comparisonEndDate.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      return {
        currentYear: currentMetrics,
        previousYear: previousMetrics,
        deltaPercent: {
          spending: calculateDelta(currentMetrics.totalSpending, previousMetrics.totalSpending),
          taxPaid: calculateDelta(currentMetrics.totalTaxPaid, previousMetrics.totalTaxPaid),
          income: calculateDelta(currentMetrics.totalIncome, previousMetrics.totalIncome),
          deductible: calculateDelta(currentMetrics.totalDeductible, previousMetrics.totalDeductible),
        },
        comparisonPeriod: `${periodStart} - ${periodEnd}`,
      };
    },

    /**
     * Gets monthly spending patterns across multiple years
     * Requires at least 2 years of data for meaningful patterns
     */
    async getSeasonalPatterns(
      userId: string,
      yearsToAnalyze: number = 3
    ): Promise<SeasonalPattern[]> {
      const currentYear = new Date().getFullYear();
      const startYear = currentYear - yearsToAnalyze + 1;

      const transactions = await prisma.transaction.findMany({
        where: {
          userId,
          date: {
            gte: new Date(startYear, 0, 1),
          },
          type: {
            not: "INCOME",
          },
        },
        select: {
          date: true,
          totalAmount: true,
          taxAmount: true,
        },
      });

      // Group by month across all years
      const monthlyData: Map<
        number,
        { spending: number[]; tax: number[] }
      > = new Map();

      for (let month = 0; month < 12; month++) {
        monthlyData.set(month, { spending: [], tax: [] });
      }

      // Track which years have data for each month
      const yearMonthSeen = new Set<string>();

      for (const tx of transactions) {
        const month = tx.date.getMonth();
        const year = tx.date.getFullYear();
        const key = `${year}-${month}`;

        if (!yearMonthSeen.has(key)) {
          yearMonthSeen.add(key);
        }

        const data = monthlyData.get(month)!;
        data.spending.push(Number(tx.totalAmount));
        data.tax.push(Number(tx.taxAmount));
      }

      // Calculate averages
      const patterns: SeasonalPattern[] = [];

      for (const [month, data] of monthlyData) {
        // Count how many unique years have data for this month
        const yearsWithData = Array.from(yearMonthSeen)
          .filter((key) => key.endsWith(`-${month}`))
          .length;

        if (yearsWithData === 0) {
          patterns.push({
            month: month + 1, // 1-indexed
            avgSpending: 0,
            avgTax: 0,
            yearsOfData: 0,
          });
          continue;
        }

        const totalSpending = data.spending.reduce((a, b) => a + b, 0);
        const totalTax = data.tax.reduce((a, b) => a + b, 0);

        patterns.push({
          month: month + 1, // 1-indexed
          avgSpending: totalSpending / yearsWithData,
          avgTax: totalTax / yearsWithData,
          yearsOfData: yearsWithData,
        });
      }

      return patterns;
    },

    /**
     * Checks if user has enough historical data for YoY comparisons
     */
    async hasEnoughHistoricalData(
      userId: string,
      minYears: number = 2,
      minTransactionsPerYear: number = 5
    ): Promise<boolean> {
      const currentYear = new Date().getFullYear();
      const yearsToCheck = Array.from(
        { length: minYears },
        (_, i) => currentYear - i
      );

      const counts = await Promise.all(
        yearsToCheck.map((year) =>
          prisma.transaction.count({
            where: {
              userId,
              date: {
                gte: new Date(year, 0, 1),
                lt: new Date(year + 1, 0, 1),
              },
            },
          })
        )
      );

      return counts.every((count) => count >= minTransactionsPerYear);
    },
  };
}

export type YoYRepository = ReturnType<typeof createYoYRepository>;
