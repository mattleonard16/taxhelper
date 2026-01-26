import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId, parseRequestBody } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { createQuarterlyPaymentSchema, quarterlyEstimatesQuerySchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  getQuarterDueDate,
  calculateQuarterlyEstimates,
  createDefaultTaxProfile,
  createEmptyTaxPeriodTotals,
  calculateSafeHarbor,
  type TaxProfile,
  type TaxPeriodTotals,
  type SafeHarborMethod,
} from "@/lib/tax-estimation";

/**
 * Calculates estimated tax amount for a specific quarter
 * Used when creating new payment records
 */
async function calculateQuarterEstimate(
  userId: string,
  taxYear: number,
  quarter: 1 | 2 | 3 | 4
): Promise<{ estimatedAmount: number; safeHarborAmount: number; safeHarborMethod: SafeHarborMethod }> {
  // Fetch tax profile and transactions in parallel
  const yearStart = new Date(taxYear, 0, 1);
  const yearEnd = new Date(taxYear, 11, 31, 23, 59, 59, 999);
  const today = new Date();
  const cutoffDate = today < yearEnd ? today : yearEnd;

  const [taxProfileRecord, transactions] = await Promise.all([
    prisma.taxProfile.findUnique({
      where: { userId },
      select: {
        filingStatus: true,
        stateTaxRate: true,
        stateCode: true,
        isSelfEmployed: true,
        priorYearTax: true,
        priorYearAGI: true,
      },
    }),
    prisma.transaction.findMany({
      where: {
        userId,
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

  // Calculate quarterly estimates
  const quarterlyEstimates = calculateQuarterlyEstimates(ytdTotals, profile, taxYear);
  const quarterEstimate = quarterlyEstimates.find((e) => e.quarter === quarter);

  if (!quarterEstimate) {
    return { estimatedAmount: 0, safeHarborAmount: 0, safeHarborMethod: "CURRENT_YEAR_90" };
  }

  // Calculate safe harbor for the full year, then divide by 4 for quarterly
  const safeHarbor = calculateSafeHarbor(profile, quarterEstimate.breakdown.totalTax);

  return {
    estimatedAmount: quarterEstimate.estimatedTax,
    safeHarborAmount: quarterEstimate.safeHarborAmount,
    safeHarborMethod: safeHarbor.method,
  };
}

/**
 * GET /api/quarterly-payments
 * List quarterly payments for a tax year
 *
 * Query params:
 *   - taxYear: Tax year to list payments for (default: current year)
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

    const payments = await prisma.quarterlyPayment.findMany({
      where: {
        userId: user.id,
        taxYear,
      },
      orderBy: { quarter: "asc" },
      select: {
        id: true,
        taxYear: true,
        quarter: true,
        dueDate: true,
        estimatedAmount: true,
        paidAmount: true,
        paidDate: true,
        paymentMethod: true,
        confirmationNum: true,
        safeHarborAmount: true,
        safeHarborMethod: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const response = NextResponse.json({
      taxYear,
      payments: payments.map((p) => ({
        id: p.id,
        taxYear: p.taxYear,
        quarter: p.quarter,
        dueDate: p.dueDate.toISOString(),
        estimatedAmount: Number(p.estimatedAmount),
        paidAmount: p.paidAmount ? Number(p.paidAmount) : null,
        paidDate: p.paidDate?.toISOString() ?? null,
        paymentMethod: p.paymentMethod,
        confirmationNum: p.confirmationNum,
        safeHarborAmount: p.safeHarborAmount ? Number(p.safeHarborAmount) : null,
        safeHarborMethod: p.safeHarborMethod,
        notes: p.notes,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      totalPaid: payments.reduce((sum, p) => sum + (p.paidAmount ? Number(p.paidAmount) : 0), 0),
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching quarterly payments", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * POST /api/quarterly-payments
 * Record a quarterly tax payment
 */
export async function POST(request: NextRequest) {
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

    const parseResult = await parseRequestBody(request, createQuarterlyPaymentSchema);
    if (!parseResult.success) {
      return attachRequestId(parseResult.error, requestId);
    }

    const { taxYear, quarter, paidAmount, paidDate, paymentMethod, confirmationNum, notes } =
      parseResult.data;

    // Calculate due date and estimated amount
    const dueDate = getQuarterDueDate(quarter as 1 | 2 | 3 | 4, taxYear);

    // Calculate the estimate for this quarter
    const estimate = await calculateQuarterEstimate(user.id, taxYear, quarter as 1 | 2 | 3 | 4);

    // Upsert the payment record (one per quarter per year per user)
    const payment = await prisma.quarterlyPayment.upsert({
      where: {
        userId_taxYear_quarter: {
          userId: user.id,
          taxYear,
          quarter,
        },
      },
      update: {
        paidAmount,
        paidDate: paidDate ? new Date(paidDate) : new Date(),
        paymentMethod,
        confirmationNum,
        notes,
        // Update estimate on subsequent payments if it was previously 0
        estimatedAmount: estimate.estimatedAmount,
        safeHarborAmount: estimate.safeHarborAmount,
        safeHarborMethod: estimate.safeHarborMethod,
      },
      create: {
        userId: user.id,
        taxYear,
        quarter,
        dueDate,
        estimatedAmount: estimate.estimatedAmount,
        safeHarborAmount: estimate.safeHarborAmount,
        safeHarborMethod: estimate.safeHarborMethod,
        paidAmount,
        paidDate: paidDate ? new Date(paidDate) : new Date(),
        paymentMethod,
        confirmationNum,
        notes,
      },
      select: {
        id: true,
        taxYear: true,
        quarter: true,
        dueDate: true,
        estimatedAmount: true,
        paidAmount: true,
        paidDate: true,
        paymentMethod: true,
        confirmationNum: true,
        safeHarborAmount: true,
        safeHarborMethod: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const response = NextResponse.json(
      {
        payment: {
          id: payment.id,
          taxYear: payment.taxYear,
          quarter: payment.quarter,
          dueDate: payment.dueDate.toISOString(),
          estimatedAmount: Number(payment.estimatedAmount),
          paidAmount: payment.paidAmount ? Number(payment.paidAmount) : null,
          paidDate: payment.paidDate?.toISOString() ?? null,
          paymentMethod: payment.paymentMethod,
          confirmationNum: payment.confirmationNum,
          safeHarborAmount: payment.safeHarborAmount ? Number(payment.safeHarborAmount) : null,
          safeHarborMethod: payment.safeHarborMethod,
          notes: payment.notes,
          createdAt: payment.createdAt,
          updatedAt: payment.updatedAt,
        },
      },
      { status: 201 }
    );

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error recording quarterly payment", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
