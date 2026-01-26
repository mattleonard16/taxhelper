import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId, parseRequestBody } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { createDeductionRuleSchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

const MAX_RULES_PER_USER = 50;

/**
 * GET /api/deduction-rules
 * List all custom deduction rules for the authenticated user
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

    const rules = await prisma.customDeductionRule.findMany({
      where: { userId: user.id },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        category: true,
        keywords: true,
        deductionPercent: true,
        irsCategory: true,
        baseConfidence: true,
        priority: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const response = NextResponse.json({
      rules: rules.map((rule) => ({
        ...rule,
        deductionPercent: Number(rule.deductionPercent),
        baseConfidence: Number(rule.baseConfidence),
      })),
      count: rules.length,
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching deduction rules", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * POST /api/deduction-rules
 * Create a new custom deduction rule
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

    // Check rule limit
    const existingCount = await prisma.customDeductionRule.count({
      where: { userId: user.id },
    });

    if (existingCount >= MAX_RULES_PER_USER) {
      return attachRequestId(
        ApiErrors.validation(`Maximum of ${MAX_RULES_PER_USER} custom rules allowed`),
        requestId
      );
    }

    const parseResult = await parseRequestBody(request, createDeductionRuleSchema);
    if (!parseResult.success) {
      return attachRequestId(parseResult.error, requestId);
    }

    const { name, category, keywords, deductionPercent, irsCategory, baseConfidence, priority, isActive } =
      parseResult.data;

    const rule = await prisma.customDeductionRule.create({
      data: {
        userId: user.id,
        name,
        category,
        keywords,
        deductionPercent,
        irsCategory,
        baseConfidence,
        priority,
        isActive,
      },
      select: {
        id: true,
        name: true,
        category: true,
        keywords: true,
        deductionPercent: true,
        irsCategory: true,
        baseConfidence: true,
        priority: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const response = NextResponse.json(
      {
        rule: {
          ...rule,
          deductionPercent: Number(rule.deductionPercent),
          baseConfidence: Number(rule.baseConfidence),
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
    logger.error("Error creating deduction rule", {
      requestId,
      userId,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
