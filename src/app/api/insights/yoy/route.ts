import { NextRequest, NextResponse } from "next/server";
import { getAuthUser, ApiErrors, getRequestId, attachRequestId } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { yoyQuerySchema } from "@/lib/schemas";
import { detectYoYInsights, formatYoYResponse } from "@/lib/insights";
import { logger } from "@/lib/logger";

/**
 * GET /api/insights/yoy
 * Get year-over-year comparison insights
 *
 * Query params:
 *   - years: Number of years to look back (default: 1, max: 5)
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

    const parseResult = yoyQuerySchema.safeParse(params);
    if (!parseResult.success) {
      return attachRequestId(
        ApiErrors.validation(
          parseResult.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")
        ),
        requestId
      );
    }

    const { years } = parseResult.data;

    // Detect YoY insights
    const result = await detectYoYInsights(user.id, years);

    // Format for API response
    const formattedResponse = formatYoYResponse(result);

    const response = NextResponse.json(formattedResponse);

    // Add cache headers for YoY data (can be cached for a while since historical)
    response.headers.set("Cache-Control", "private, max-age=300"); // 5 minutes

    rateLimitResult.headers.forEach((value, key) => {
      response.headers.set(key, value);
    });
    response.headers.set("X-Request-Id", requestId);

    return response;
  } catch (error) {
    logger.error("Error fetching YoY insights", {
      requestId,
      userId,
      path: request.nextUrl.pathname,
      method: request.method,
      error,
    });
    return attachRequestId(ApiErrors.internal(), requestId);
  }
}
