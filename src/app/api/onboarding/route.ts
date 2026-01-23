import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

export interface OnboardingStatus {
  hasTransaction: boolean;
  hasReceipt: boolean;
  hasTaxRate: boolean;
  hasInsight: boolean;
  allComplete: boolean;
  sampleDataLoaded: boolean;
}

/**
 * GET /api/onboarding
 * Returns the onboarding completion status for the current user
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

    // Combine multiple queries for efficiency:
    // - Single query for user data + transaction counts using raw aggregation
    // - Separate query for insight runs (different model)
    const [transactionStats, userData, insightCount] = await Promise.all([
      // Single query with conditional counts for all transaction-related checks
      prisma.$queryRaw<[{ total: bigint; with_receipt: bigint; demo: bigint }]>`
        SELECT
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE "receiptPath" IS NOT NULL) as with_receipt,
          COUNT(*) FILTER (WHERE "description" LIKE '[DEMO]%') as demo
        FROM "Transaction"
        WHERE "userId" = ${user.id}
        LIMIT 1
      `,
      // Get user settings for tax rate
      prisma.user.findUnique({
        where: { id: user.id },
        select: { defaultTaxRate: true },
      }),
      // Has at least 1 insight from a recent run
      prisma.insightRun.count({
        where: {
          userId: user.id,
          insights: { some: {} },
        },
        take: 1,
      }),
    ]);

    const stats = transactionStats[0] || { total: BigInt(0), with_receipt: BigInt(0), demo: BigInt(0) };
    const hasTransaction = Number(stats.total) > 0;
    const hasReceipt = Number(stats.with_receipt) > 0;
    const hasTaxRate = userData?.defaultTaxRate !== null;
    const hasInsight = insightCount > 0;
    const sampleDataLoaded = Number(stats.demo) > 0;
    const allComplete = hasTransaction && hasReceipt && hasTaxRate && hasInsight;

    const status: OnboardingStatus = {
      hasTransaction,
      hasReceipt,
      hasTaxRate,
      hasInsight,
      allComplete,
      sampleDataLoaded,
    };

    const response = NextResponse.json(status);

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching onboarding status", {
      requestId,
      userId,
      path: request.nextUrl.pathname,
      method: request.method,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
