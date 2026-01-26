import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId, parseRequestBody } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { updateDeductionRuleSchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

type RouteParams = {
  params: Promise<{ id: string }>;
};

/**
 * GET /api/deduction-rules/[id]
 * Get a single custom deduction rule
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  const requestId = getRequestId(request);
  const { id } = await params;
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

    const rule = await prisma.customDeductionRule.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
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

    if (!rule) {
      return attachRequestId(ApiErrors.notFound("Deduction rule"), requestId);
    }

    // Ensure user owns this rule
    if (rule.userId !== user.id) {
      return attachRequestId(ApiErrors.forbidden(), requestId);
    }

    const response = NextResponse.json({
      rule: {
        id: rule.id,
        name: rule.name,
        category: rule.category,
        keywords: rule.keywords,
        deductionPercent: Number(rule.deductionPercent),
        irsCategory: rule.irsCategory,
        baseConfidence: Number(rule.baseConfidence),
        priority: rule.priority,
        isActive: rule.isActive,
        createdAt: rule.createdAt,
        updatedAt: rule.updatedAt,
      },
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching deduction rule", {
      requestId,
      userId,
      ruleId: id,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * PUT /api/deduction-rules/[id]
 * Update a custom deduction rule
 */
export async function PUT(request: NextRequest, { params }: RouteParams) {
  const requestId = getRequestId(request);
  const { id } = await params;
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

    // Check rule exists and belongs to user
    const existingRule = await prisma.customDeductionRule.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!existingRule) {
      return attachRequestId(ApiErrors.notFound("Deduction rule"), requestId);
    }

    if (existingRule.userId !== user.id) {
      return attachRequestId(ApiErrors.forbidden(), requestId);
    }

    const parseResult = await parseRequestBody(request, updateDeductionRuleSchema);
    if (!parseResult.success) {
      return attachRequestId(parseResult.error, requestId);
    }

    const updates = parseResult.data;

    // Build update data, only including defined fields
    const updateData: Record<string, unknown> = {};
    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.category !== undefined) updateData.category = updates.category;
    if (updates.keywords !== undefined) updateData.keywords = updates.keywords;
    if (updates.deductionPercent !== undefined) updateData.deductionPercent = updates.deductionPercent;
    if (updates.irsCategory !== undefined) updateData.irsCategory = updates.irsCategory;
    if (updates.baseConfidence !== undefined) updateData.baseConfidence = updates.baseConfidence;
    if (updates.priority !== undefined) updateData.priority = updates.priority;
    if (updates.isActive !== undefined) updateData.isActive = updates.isActive;

    const rule = await prisma.customDeductionRule.update({
      where: { id },
      data: updateData,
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
      rule: {
        ...rule,
        deductionPercent: Number(rule.deductionPercent),
        baseConfidence: Number(rule.baseConfidence),
      },
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error updating deduction rule", {
      requestId,
      userId,
      ruleId: id,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * DELETE /api/deduction-rules/[id]
 * Delete a custom deduction rule
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  const requestId = getRequestId(request);
  const { id } = await params;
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

    // Check rule exists and belongs to user
    const existingRule = await prisma.customDeductionRule.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!existingRule) {
      return attachRequestId(ApiErrors.notFound("Deduction rule"), requestId);
    }

    if (existingRule.userId !== user.id) {
      return attachRequestId(ApiErrors.forbidden(), requestId);
    }

    await prisma.customDeductionRule.delete({
      where: { id },
    });

    const response = NextResponse.json({ success: true }, { status: 200 });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error deleting deduction rule", {
      requestId,
      userId,
      ruleId: id,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
