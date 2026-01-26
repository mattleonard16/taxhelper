/**
 * Year-over-Year Comparison Insight Detector
 *
 * Detects significant changes in spending, tax, and income patterns
 * when comparing the same calendar period across years.
 */

import { INSIGHT_TYPES, YOY_THRESHOLDS, type Insight, type InsightExplanation } from "./types";
import { createYoYRepository, type YoYComparison, type SeasonalPattern } from "./yoy-repository";

export type YoYInsightResult = {
  insights: Insight[];
  comparison: YoYComparison | null;
  seasonalPatterns: SeasonalPattern[];
  hasEnoughData: boolean;
};

/**
 * Detects YoY comparison insights for a user
 */
export async function detectYoYInsights(
  userId: string,
  yearsBack: number = 1
): Promise<YoYInsightResult> {
  const repository = createYoYRepository();
  const currentYear = new Date().getFullYear();

  // Check if user has enough historical data
  const hasEnoughData = await repository.hasEnoughHistoricalData(
    userId,
    2,
    YOY_THRESHOLDS.MIN_TRANSACTIONS_PER_YEAR
  );

  if (!hasEnoughData) {
    return {
      insights: [],
      comparison: null,
      seasonalPatterns: [],
      hasEnoughData: false,
    };
  }

  // Get YoY comparison
  const comparison = await repository.getYoYComparison(userId, currentYear, yearsBack);

  // Get seasonal patterns (requires 2+ years)
  const seasonalPatterns = await repository.getSeasonalPatterns(userId, 3);

  const insights: Insight[] = [];

  if (comparison) {
    // Check spending change
    if (Math.abs(comparison.deltaPercent.spending) >= YOY_THRESHOLDS.MIN_CHANGE_PERCENT) {
      const insight = createSpendingChangeInsight(comparison);
      if (insight) insights.push(insight);
    }

    // Check tax change
    if (Math.abs(comparison.deltaPercent.taxPaid) >= YOY_THRESHOLDS.MIN_CHANGE_PERCENT) {
      const insight = createTaxChangeInsight(comparison);
      if (insight) insights.push(insight);
    }

    // Check income change
    if (Math.abs(comparison.deltaPercent.income) >= YOY_THRESHOLDS.MIN_CHANGE_PERCENT) {
      const insight = createIncomeChangeInsight(comparison);
      if (insight) insights.push(insight);
    }

    // Check deductible change
    if (Math.abs(comparison.deltaPercent.deductible) >= YOY_THRESHOLDS.MIN_CHANGE_PERCENT) {
      const insight = createDeductibleChangeInsight(comparison);
      if (insight) insights.push(insight);
    }
  }

  return {
    insights,
    comparison,
    seasonalPatterns,
    hasEnoughData: true,
  };
}

function createSpendingChangeInsight(comparison: YoYComparison): Insight | null {
  const delta = comparison.deltaPercent.spending;
  const isIncrease = delta > 0;
  const percentChange = Math.abs(delta * 100).toFixed(1);

  const title = isIncrease
    ? `Spending up ${percentChange}% vs last year`
    : `Spending down ${percentChange}% vs last year`;

  const currentAmount = formatCurrency(comparison.currentYear.totalSpending);
  const previousAmount = formatCurrency(comparison.previousYear.totalSpending);

  const summary = isIncrease
    ? `Your spending this period (${currentAmount}) is ${percentChange}% higher than the same period last year (${previousAmount}).`
    : `Your spending this period (${currentAmount}) is ${percentChange}% lower than the same period last year (${previousAmount}).`;

  const explanation: InsightExplanation = {
    reason: `Comparing spending from ${comparison.comparisonPeriod} across ${comparison.currentYear.year} and ${comparison.previousYear.year}`,
    thresholds: [
      {
        name: "YoY Change",
        actual: `${(delta * 100).toFixed(1)}%`,
        threshold: `±${(YOY_THRESHOLDS.MIN_CHANGE_PERCENT * 100).toFixed(0)}%`,
      },
    ],
    suggestion: isIncrease
      ? "Review recent purchases to identify areas where you might reduce spending."
      : "Great job managing your spending! Consider investing the savings.",
  };

  return {
    type: INSIGHT_TYPES.YOY_COMPARISON,
    title,
    summary,
    severityScore: calculateSeverity(delta),
    supportingTransactionIds: [],
    explanation,
  };
}

function createTaxChangeInsight(comparison: YoYComparison): Insight | null {
  const delta = comparison.deltaPercent.taxPaid;
  const isIncrease = delta > 0;
  const percentChange = Math.abs(delta * 100).toFixed(1);

  const title = isIncrease
    ? `Tax paid up ${percentChange}% vs last year`
    : `Tax paid down ${percentChange}% vs last year`;

  const currentAmount = formatCurrency(comparison.currentYear.totalTaxPaid);
  const previousAmount = formatCurrency(comparison.previousYear.totalTaxPaid);

  const summary = isIncrease
    ? `You've paid ${currentAmount} in tax this period, up ${percentChange}% from ${previousAmount} last year.`
    : `You've paid ${currentAmount} in tax this period, down ${percentChange}% from ${previousAmount} last year.`;

  const explanation: InsightExplanation = {
    reason: `Comparing tax paid from ${comparison.comparisonPeriod} across ${comparison.currentYear.year} and ${comparison.previousYear.year}`,
    thresholds: [
      {
        name: "YoY Change",
        actual: `${(delta * 100).toFixed(1)}%`,
        threshold: `±${(YOY_THRESHOLDS.MIN_CHANGE_PERCENT * 100).toFixed(0)}%`,
      },
    ],
    suggestion: isIncrease
      ? "Higher tax payments may indicate increased spending. Review tax-efficient purchasing strategies."
      : "Lower tax payments could indicate reduced spending or more tax-efficient purchases.",
  };

  return {
    type: INSIGHT_TYPES.YOY_COMPARISON,
    title,
    summary,
    severityScore: calculateSeverity(delta),
    supportingTransactionIds: [],
    explanation,
  };
}

function createIncomeChangeInsight(comparison: YoYComparison): Insight | null {
  const delta = comparison.deltaPercent.income;

  // Skip if there's no income in either year
  if (comparison.currentYear.totalIncome === 0 && comparison.previousYear.totalIncome === 0) {
    return null;
  }

  const isIncrease = delta > 0;
  const percentChange = Math.abs(delta * 100).toFixed(1);

  const title = isIncrease
    ? `Income up ${percentChange}% vs last year`
    : `Income down ${percentChange}% vs last year`;

  const currentAmount = formatCurrency(comparison.currentYear.totalIncome);
  const previousAmount = formatCurrency(comparison.previousYear.totalIncome);

  const summary = isIncrease
    ? `Your recorded income this period (${currentAmount}) is ${percentChange}% higher than last year (${previousAmount}).`
    : `Your recorded income this period (${currentAmount}) is ${percentChange}% lower than last year (${previousAmount}).`;

  const explanation: InsightExplanation = {
    reason: `Comparing income from ${comparison.comparisonPeriod} across ${comparison.currentYear.year} and ${comparison.previousYear.year}`,
    thresholds: [
      {
        name: "YoY Change",
        actual: `${(delta * 100).toFixed(1)}%`,
        threshold: `±${(YOY_THRESHOLDS.MIN_CHANGE_PERCENT * 100).toFixed(0)}%`,
      },
    ],
    suggestion: isIncrease
      ? "Higher income may affect your quarterly tax estimates. Review your estimated payments."
      : "Lower income may allow for reduced quarterly estimates. Consult a tax professional.",
  };

  // Income insights have higher severity for significant changes
  const severity = Math.min(10, Math.ceil(Math.abs(delta) * 10 * YOY_THRESHOLDS.SEVERITY_PER_10_PERCENT));

  return {
    type: INSIGHT_TYPES.YOY_COMPARISON,
    title,
    summary,
    severityScore: severity,
    supportingTransactionIds: [],
    explanation,
  };
}

function createDeductibleChangeInsight(comparison: YoYComparison): Insight | null {
  const delta = comparison.deltaPercent.deductible;

  // Skip if there are no deductibles in either year
  if (comparison.currentYear.totalDeductible === 0 && comparison.previousYear.totalDeductible === 0) {
    return null;
  }

  const isIncrease = delta > 0;
  const percentChange = Math.abs(delta * 100).toFixed(1);

  const title = isIncrease
    ? `Deductible expenses up ${percentChange}%`
    : `Deductible expenses down ${percentChange}%`;

  const currentAmount = formatCurrency(comparison.currentYear.totalDeductible);
  const previousAmount = formatCurrency(comparison.previousYear.totalDeductible);

  const summary = isIncrease
    ? `Your deductible expenses (${currentAmount}) are ${percentChange}% higher than last year (${previousAmount}).`
    : `Your deductible expenses (${currentAmount}) are ${percentChange}% lower than last year (${previousAmount}).`;

  const explanation: InsightExplanation = {
    reason: `Comparing deductible expenses from ${comparison.comparisonPeriod}`,
    thresholds: [
      {
        name: "YoY Change",
        actual: `${(delta * 100).toFixed(1)}%`,
        threshold: `±${(YOY_THRESHOLDS.MIN_CHANGE_PERCENT * 100).toFixed(0)}%`,
      },
    ],
    suggestion: isIncrease
      ? "More deductible expenses can reduce your tax liability. Keep good records for tax time."
      : "Review your spending for potentially deductible business expenses you may have missed.",
  };

  return {
    type: INSIGHT_TYPES.YOY_COMPARISON,
    title,
    summary,
    severityScore: calculateSeverity(delta),
    supportingTransactionIds: [],
    explanation,
  };
}

function calculateSeverity(delta: number): number {
  // Severity increases with the magnitude of change
  // Every 10% change adds SEVERITY_PER_10_PERCENT to the score
  const severity = Math.ceil(Math.abs(delta) * 10 * YOY_THRESHOLDS.SEVERITY_PER_10_PERCENT);
  return Math.min(10, Math.max(1, severity));
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Formats YoY metrics for API response
 */
export function formatYoYResponse(result: YoYInsightResult) {
  const { comparison, seasonalPatterns, hasEnoughData, insights } = result;

  if (!hasEnoughData || !comparison) {
    return {
      hasEnoughData,
      comparison: null,
      seasonalPatterns: [],
      insights: [],
    };
  }

  return {
    hasEnoughData: true,
    comparison: {
      period: comparison.comparisonPeriod,
      currentYear: {
        year: comparison.currentYear.year,
        spending: comparison.currentYear.totalSpending,
        taxPaid: comparison.currentYear.totalTaxPaid,
        income: comparison.currentYear.totalIncome,
        deductible: comparison.currentYear.totalDeductible,
        transactions: comparison.currentYear.transactionCount,
      },
      previousYear: {
        year: comparison.previousYear.year,
        spending: comparison.previousYear.totalSpending,
        taxPaid: comparison.previousYear.totalTaxPaid,
        income: comparison.previousYear.totalIncome,
        deductible: comparison.previousYear.totalDeductible,
        transactions: comparison.previousYear.transactionCount,
      },
      changes: {
        spending: {
          percent: comparison.deltaPercent.spending,
          direction: comparison.deltaPercent.spending > 0 ? "up" : "down",
        },
        taxPaid: {
          percent: comparison.deltaPercent.taxPaid,
          direction: comparison.deltaPercent.taxPaid > 0 ? "up" : "down",
        },
        income: {
          percent: comparison.deltaPercent.income,
          direction: comparison.deltaPercent.income > 0 ? "up" : "down",
        },
        deductible: {
          percent: comparison.deltaPercent.deductible,
          direction: comparison.deltaPercent.deductible > 0 ? "up" : "down",
        },
      },
    },
    seasonalPatterns: seasonalPatterns.map((p) => ({
      month: p.month,
      monthName: new Date(2024, p.month - 1, 1).toLocaleString("en-US", { month: "short" }),
      avgSpending: p.avgSpending,
      avgTax: p.avgTax,
      yearsOfData: p.yearsOfData,
    })),
    insights,
  };
}
