import { NextRequest, NextResponse } from 'next/server';
import { getAuthUser, ApiErrors } from '@/lib/api-utils';
import { logger } from '@/lib/logger';
import { seedTestData, clearTestData, getSeedSummary, getUserProfile } from '@/lib/seed-data';
import type { UserProfileKey } from '@/lib/seed-data';

/**
 * Comprehensive test data seeding endpoint
 *
 * This endpoint seeds realistic data for testing all dashboard features:
 * - 50+ transactions with insight patterns
 * - Receipt jobs at all processing stages
 * - Recurring transactions and tax templates
 * - User profile configuration
 *
 * SECURITY: Protected by development-only checks and authentication
 */

function isDevRouteEnabled(): boolean {
  // Must not be production
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  // Require explicit opt-in via environment variable
  if (process.env.ENABLE_DEV_ROUTES !== 'true') {
    return false;
  }
  return true;
}

interface SeedRequestBody {
  profile?: UserProfileKey;
  clearExisting?: boolean;
  includeReceipts?: boolean;
  includeRecurring?: boolean;
  includeTemplates?: boolean;
  prefix?: string;
}

/**
 * POST /api/seed/comprehensive
 *
 * Seeds comprehensive test data for the authenticated user
 *
 * Body:
 * - profile: "freelancer" | "employee" | "remoteWorker" | "gigWorker" (default: "freelancer")
 * - clearExisting: boolean (default: true)
 * - includeReceipts: boolean (default: true)
 * - includeRecurring: boolean (default: true)
 * - includeTemplates: boolean (default: true)
 * - prefix: string (default: "[TEST]")
 */
export async function POST(request: NextRequest) {
  // Security check: require explicit dev route enablement
  if (!isDevRouteEnabled()) {
    return NextResponse.json(
      { error: 'Dev routes are not enabled. Set ENABLE_DEV_ROUTES=true in development.' },
      { status: 403 }
    );
  }

  try {
    const user = await getAuthUser();
    if (!user) {
      return ApiErrors.unauthorized();
    }

    // Parse request body
    let body: SeedRequestBody = {};
    try {
      body = await request.json();
    } catch {
      // Empty body is OK, use defaults
    }

    const {
      profile = 'freelancer',
      clearExisting = true,
      includeReceipts = true,
      includeRecurring = true,
      includeTemplates = true,
      prefix = '[TEST]',
    } = body;

    logger.info('Starting comprehensive seed', {
      userId: user.id,
      profile,
      clearExisting,
      includeReceipts,
      includeRecurring,
      includeTemplates,
    });

    // Seed the data
    const result = await seedTestData({
      userId: user.id,
      userProfile: getUserProfile(profile),
      clearExisting,
      includeReceipts,
      includeRecurring,
      includeTemplates,
      prefix,
    });

    // Get summary
    const summary = await getSeedSummary(user.id, prefix);

    logger.info('Comprehensive seed completed', {
      userId: user.id,
      result,
      summary,
    });

    return NextResponse.json({
      success: true,
      seeded: result,
      summary: {
        counts: summary.counts,
        totalSpent: summary.totals.totalSpent,
        totalTax: summary.totals.totalTax,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Comprehensive seed error', { message });
    return NextResponse.json({ error: 'Seed failed' }, { status: 500 });
  }
}

/**
 * DELETE /api/seed/comprehensive
 *
 * Clears all seeded test data for the authenticated user
 *
 * Query params:
 * - prefix: string (default: "[TEST]") - Only clear data with this prefix
 */
export async function DELETE(request: NextRequest) {
  // Security check
  if (!isDevRouteEnabled()) {
    return NextResponse.json(
      { error: 'Dev routes are not enabled. Set ENABLE_DEV_ROUTES=true in development.' },
      { status: 403 }
    );
  }

  try {
    const user = await getAuthUser();
    if (!user) {
      return ApiErrors.unauthorized();
    }

    const { searchParams } = new URL(request.url);
    const prefix = searchParams.get('prefix') || '[TEST]';

    logger.info('Clearing seeded data', { userId: user.id, prefix });

    await clearTestData(user.id, prefix);

    return NextResponse.json({
      success: true,
      message: `Cleared all data with prefix "${prefix}"`,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Clear seed data error', { message });
    return NextResponse.json({ error: 'Clear failed' }, { status: 500 });
  }
}

/**
 * GET /api/seed/comprehensive
 *
 * Returns summary of currently seeded data
 */
export async function GET(request: NextRequest) {
  // Security check
  if (!isDevRouteEnabled()) {
    return NextResponse.json(
      { error: 'Dev routes are not enabled. Set ENABLE_DEV_ROUTES=true in development.' },
      { status: 403 }
    );
  }

  try {
    const user = await getAuthUser();
    if (!user) {
      return ApiErrors.unauthorized();
    }

    const { searchParams } = new URL(request.url);
    const prefix = searchParams.get('prefix') || '[TEST]';

    const summary = await getSeedSummary(user.id, prefix);

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Get seed summary error', { message });
    return NextResponse.json({ error: 'Failed to get summary' }, { status: 500 });
  }
}
