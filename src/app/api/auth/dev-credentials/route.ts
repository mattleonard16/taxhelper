import { NextResponse } from "next/server";

/**
 * Returns dev login credentials if dev login is enabled and allowed.
 * This endpoint only works in non-production environments.
 *
 * Security: Credentials are returned server-side only when explicitly allowed,
 * preventing exposure in client bundles via NEXT_PUBLIC_ variables.
 */
export async function GET() {
  // Multiple layers of production checks
  const devLoginEnabled = process.env.ENABLE_DEV_LOGIN === "true";
  const isProduction = process.env.NODE_ENV === "production";
  const isVercelProduction = process.env.VERCEL_ENV === "production";

  // Security headers to prevent caching credentials
  const securityHeaders = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
  };

  if (!devLoginEnabled || isProduction || isVercelProduction) {
    return NextResponse.json(
      { available: false },
      { status: 403, headers: securityHeaders }
    );
  }

  const email = process.env.DEV_LOGIN_EMAIL;
  const password = process.env.DEV_LOGIN_PASSWORD;

  if (!email || !password) {
    return NextResponse.json(
      { available: false },
      { status: 404, headers: securityHeaders }
    );
  }

  return NextResponse.json({
    available: true,
    email,
    password,
  }, { headers: securityHeaders });
}
