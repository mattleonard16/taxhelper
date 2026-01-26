import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId, parseRequestBody } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { updateTaxProfileSchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

/**
 * GET /api/tax-profile
 * Get the user's tax profile for quarterly estimates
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

    const profile = await prisma.taxProfile.findUnique({
      where: { userId: user.id },
      select: {
        id: true,
        filingStatus: true,
        stateTaxRate: true,
        stateCode: true,
        isSelfEmployed: true,
        priorYearTax: true,
        priorYearAGI: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    // Return null profile if not set up yet
    if (!profile) {
      const response = NextResponse.json({
        profile: null,
        isSetUp: false,
      });
      rateLimitResult.headers.forEach((value, key) => {
        response.headers.set(key, value);
      });
      response.headers.set("X-Request-Id", requestId);
      return response;
    }

    const response = NextResponse.json({
      profile: {
        id: profile.id,
        filingStatus: profile.filingStatus,
        stateTaxRate: profile.stateTaxRate ? Number(profile.stateTaxRate) : null,
        stateCode: profile.stateCode,
        isSelfEmployed: profile.isSelfEmployed,
        priorYearTax: profile.priorYearTax ? Number(profile.priorYearTax) : null,
        priorYearAGI: profile.priorYearAGI ? Number(profile.priorYearAGI) : null,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      },
      isSetUp: true,
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching tax profile", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * PUT /api/tax-profile
 * Create or update the user's tax profile
 */
export async function PUT(request: NextRequest) {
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

    const parseResult = await parseRequestBody(request, updateTaxProfileSchema);
    if (!parseResult.success) {
      return attachRequestId(parseResult.error, requestId);
    }

    const updates = parseResult.data;

    // Upsert the tax profile
    const profile = await prisma.taxProfile.upsert({
      where: { userId: user.id },
      update: {
        ...(updates.filingStatus !== undefined && { filingStatus: updates.filingStatus }),
        ...(updates.stateTaxRate !== undefined && { stateTaxRate: updates.stateTaxRate }),
        ...(updates.stateCode !== undefined && { stateCode: updates.stateCode }),
        ...(updates.isSelfEmployed !== undefined && { isSelfEmployed: updates.isSelfEmployed }),
        ...(updates.priorYearTax !== undefined && { priorYearTax: updates.priorYearTax }),
        ...(updates.priorYearAGI !== undefined && { priorYearAGI: updates.priorYearAGI }),
      },
      create: {
        userId: user.id,
        filingStatus: updates.filingStatus ?? "SINGLE",
        stateTaxRate: updates.stateTaxRate ?? null,
        stateCode: updates.stateCode ?? null,
        isSelfEmployed: updates.isSelfEmployed ?? false,
        priorYearTax: updates.priorYearTax ?? null,
        priorYearAGI: updates.priorYearAGI ?? null,
      },
      select: {
        id: true,
        filingStatus: true,
        stateTaxRate: true,
        stateCode: true,
        isSelfEmployed: true,
        priorYearTax: true,
        priorYearAGI: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const response = NextResponse.json({
      profile: {
        id: profile.id,
        filingStatus: profile.filingStatus,
        stateTaxRate: profile.stateTaxRate ? Number(profile.stateTaxRate) : null,
        stateCode: profile.stateCode,
        isSelfEmployed: profile.isSelfEmployed,
        priorYearTax: profile.priorYearTax ? Number(profile.priorYearTax) : null,
        priorYearAGI: profile.priorYearAGI ? Number(profile.priorYearAGI) : null,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      },
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error updating tax profile", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
