import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { quarterlyEstimatesQuerySchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  generateAnnualTaxSummary,
  createDefaultTaxProfile,
  createEmptyTaxPeriodTotals,
  getUpcomingDeadlines,
  formatCurrency,
  getSafeHarborDescription,
  type TaxProfile,
  type TaxPeriodTotals,
} from "@/lib/tax-estimation";

/**
 * GET /api/quarterly-estimates
 * Calculate quarterly tax estimates based on YTD income/expenses
 *
 * Query params:
 *   - taxYear: Tax year to calculate for (default: current year)
 */
export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);
  let userId: string | undefined;

  try {
    const user = await getAuthUser();
    if (!user) {
      return attachRequestId(ApiErrors.unauthorized(), requestId);
    }
    userId = user.id;

    const rateLimitResult = await checkRateLimit(user.id, RateLimitConfig.api);
    if (!rateLimitResult.success) {
      return attachRequestId(rateLimitedResponse(rateLimitResult), requestId);
    }

    const { searchParams } = new URL(request.url);
    const params: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      params[key] = value;
    });

    const parseResult = quarterlyEstimatesQuerySchema.safeParse(params);
    if (!parseResult.success) {
      return attachRequestId(
        ApiErrors.validation(
          parseResult.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
        ),
        requestId
      );
    }

    const taxYear = parseResult.data.taxYear ?? new Date().getFullYear();

    // Calculate date range: from Jan 1 of taxYear to earlier of today or Dec 31 of taxYear
    const yearStart = new Date(taxYear, 0, 1);
    const yearEnd = new Date(taxYear, 11, 31, 23, 59, 59, 999);
    const today = new Date();
    const cutoffDate = today < yearEnd ? today : yearEnd;

    // Fetch tax profile and YTD transactions in parallel
    const [taxProfileRecord, transactions, payments] = await Promise.all([
      prisma.taxProfile.findUnique({
        where: { userId: user.id },
      }),
      prisma.transaction.findMany({
        where: {
          userId: user.id,
          date: {
            gte: yearStart,
            lte: cutoffDate,
          },
        },
        select: {
          type: true,
          totalAmount: true,
          taxAmount: true,
          isDeductible: true,
        },
      }),
      prisma.quarterlyPayment.findMany({
        where: {
          userId: user.id,
          taxYear,
        },
        select: {
          quarter: true,
          paidAmount: true,
        },
      }),
    ]);

    // Build tax profile from DB or use defaults
    const profile: TaxProfile = taxProfileRecord
      ? {
          filingStatus: taxProfileRecord.filingStatus,
          stateTaxRate: taxProfileRecord.stateTaxRate ? Number(taxProfileRecord.stateTaxRate) : null,
          stateCode: taxProfileRecord.stateCode,
          isSelfEmployed: taxProfileRecord.isSelfEmployed,
          priorYearTax: taxProfileRecord.priorYearTax ? Number(taxProfileRecord.priorYearTax) : null,
          priorYearAGI: taxProfileRecord.priorYearAGI ? Number(taxProfileRecord.priorYearAGI) : null,
        }
      : createDefaultTaxProfile();

    // Calculate YTD totals
    const ytdTotals: TaxPeriodTotals = createEmptyTaxPeriodTotals(taxYear);

    for (const tx of transactions) {
      const amount = Number(tx.totalAmount);
      const taxAmount = Number(tx.taxAmount);

      if (tx.type === "INCOME") {
        ytdTotals.totalIncome += amount;
      }

      if (tx.isDeductible) {
        ytdTotals.totalDeductions += amount;
      }

      ytdTotals.taxPaid += taxAmount;
    }

    // Calculate total paid this year
    const totalPaidYTD = payments.reduce(
      (sum, p) => sum + (p.paidAmount ? Number(p.paidAmount) : 0),
      0
    );

    // Generate annual summary
    const summary = generateAnnualTaxSummary(ytdTotals, profile, taxYear, totalPaidYTD);

    // Get upcoming deadlines with status
    const deadlines = getUpcomingDeadlines(taxYear);
    const paymentsByQuarter = new Map(payments.map((p) => [p.quarter, Number(p.paidAmount ?? 0)]));

    const response = NextResponse.json({
      taxYear,
      hasProfile: !!taxProfileRecord,
      profile: {
        filingStatus: profile.filingStatus,
        isSelfEmployed: profile.isSelfEmployed,
        stateCode: profile.stateCode,
        hasPriorYearData: profile.priorYearTax !== null,
      },
      ytdTotals: {
        income: ytdTotals.totalIncome,
        deductions: ytdTotals.totalDeductions,
        taxPaid: ytdTotals.taxPaid,
        transactionCount: transactions.length,
      },
      annualEstimate: {
        estimatedTax: summary.estimatedAnnualTax,
        estimatedTaxFormatted: formatCurrency(summary.estimatedAnnualTax),
        breakdown: {
          grossIncome: summary.breakdown.grossIncome,
          selfEmploymentIncome: summary.breakdown.selfEmploymentIncome,
          deductions: summary.breakdown.deductions,
          taxableIncome: summary.breakdown.taxableIncome,
          federalTax: summary.breakdown.federalTax,
          selfEmploymentTax: summary.breakdown.selfEmploymentTax,
          stateTax: summary.breakdown.stateTax,
        },
      },
      safeHarbor: {
        amount: summary.safeHarbor.amount,
        method: summary.safeHarbor.method,
        description: getSafeHarborDescription(summary.safeHarbor.method),
        priorYearOption: summary.safeHarbor.priorYearMethod
          ? {
              method: summary.safeHarbor.priorYearMethod.method,
              amount: summary.safeHarbor.priorYearMethod.amount,
            }
          : null,
        currentYearOption: {
          method: summary.safeHarbor.currentYearMethod.method,
          amount: summary.safeHarbor.currentYearMethod.amount,
        },
      },
      quarters: deadlines.map((d) => {
        const estimate = summary.quarterlyEstimates.find((e) => e.quarter === d.quarter);
        const paidAmount = paymentsByQuarter.get(d.quarter) ?? 0;

        return {
          quarter: d.quarter,
          dueDate: d.dueDate.toISOString(),
          dueDateFormatted: d.dueDate.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          daysUntilDue: d.daysUntilDue,
          isOverdue: d.isOverdue,
          estimatedTax: estimate?.estimatedTax ?? 0,
          safeHarborAmount: estimate?.safeHarborAmount ?? 0,
          recommendedPayment: Math.max(estimate?.estimatedTax ?? 0, estimate?.safeHarborAmount ?? 0),
          paidAmount,
          isPaid: paidAmount > 0,
          remaining: Math.max(0, (estimate?.estimatedTax ?? 0) - paidAmount),
        };
      }),
      totalPaid: totalPaidYTD,
      remainingLiability: summary.remainingLiability,
    });

    // Add cache headers
    response.headers.set("Cache-Control", "private, max-age=60"); // 1 minute cache

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error calculating quarterly estimates", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
