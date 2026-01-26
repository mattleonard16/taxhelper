import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId, parseRequestBody } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { updateQuarterlyPaymentSchema } from "@/lib/schemas";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

type RouteParams = {
  params: Promise<{ id: string }>;
};

/**
 * GET /api/quarterly-payments/[id]
 * Get a single quarterly payment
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

    const payment = await prisma.quarterlyPayment.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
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

    if (!payment) {
      return attachRequestId(ApiErrors.notFound("Payment"), requestId);
    }

    if (payment.userId !== user.id) {
      return attachRequestId(ApiErrors.forbidden(), requestId);
    }

    const response = NextResponse.json({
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
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching quarterly payment", {
      requestId,
      userId,
      paymentId: id,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * PUT /api/quarterly-payments/[id]
 * Update a quarterly payment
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

    // Check payment exists and belongs to user
    const existingPayment = await prisma.quarterlyPayment.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!existingPayment) {
      return attachRequestId(ApiErrors.notFound("Payment"), requestId);
    }

    if (existingPayment.userId !== user.id) {
      return attachRequestId(ApiErrors.forbidden(), requestId);
    }

    const parseResult = await parseRequestBody(request, updateQuarterlyPaymentSchema);
    if (!parseResult.success) {
      return attachRequestId(parseResult.error, requestId);
    }

    const updates = parseResult.data;

    // Build update data
    const updateData: Record<string, unknown> = {};
    if (updates.paidAmount !== undefined) updateData.paidAmount = updates.paidAmount;
    if (updates.paidDate !== undefined) {
      updateData.paidDate = updates.paidDate ? new Date(updates.paidDate) : null;
    }
    if (updates.paymentMethod !== undefined) updateData.paymentMethod = updates.paymentMethod;
    if (updates.confirmationNum !== undefined) updateData.confirmationNum = updates.confirmationNum;
    if (updates.notes !== undefined) updateData.notes = updates.notes;

    const payment = await prisma.quarterlyPayment.update({
      where: { id },
      data: updateData,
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
    });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error updating quarterly payment", {
      requestId,
      userId,
      paymentId: id,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}

/**
 * DELETE /api/quarterly-payments/[id]
 * Delete a quarterly payment record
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

    // Check payment exists and belongs to user
    const existingPayment = await prisma.quarterlyPayment.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!existingPayment) {
      return attachRequestId(ApiErrors.notFound("Payment"), requestId);
    }

    if (existingPayment.userId !== user.id) {
      return attachRequestId(ApiErrors.forbidden(), requestId);
    }

    await prisma.quarterlyPayment.delete({
      where: { id },
    });

    const response = NextResponse.json({ success: true }, { status: 200 });

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error deleting quarterly payment", {
      requestId,
      userId,
      paymentId: id,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
