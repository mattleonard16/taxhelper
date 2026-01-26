import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { getRequestId, attachRequestId } from "@/lib/api-utils";
import { checkRateLimit, RateLimitConfig, rateLimitedResponse } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";

const registerSchema = z.object({
    email: z.string().email("Invalid email address"),
    password: z.string().min(12, "Password must be at least 12 characters"),
    name: z.string().optional(),
});

export async function POST(request: NextRequest) {
    const requestId = getRequestId(request);

    try {
        const body = await request.json();
        const parseResult = registerSchema.safeParse(body);

        if (!parseResult.success) {
            const errors = parseResult.error.issues.map(i => i.message).join(", ");
            return attachRequestId(
                NextResponse.json({ error: errors }, { status: 400 }),
                requestId
            );
        }

        const { email, password, name } = parseResult.data;

        // Rate limiting based on email to prevent brute force
        const rateLimitResult = await checkRateLimit(email, RateLimitConfig.auth);
        if (!rateLimitResult.success) {
            return attachRequestId(rateLimitedResponse(rateLimitResult), requestId);
        }

        // Check if user already exists
        const existingUser = await prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            return attachRequestId(
                NextResponse.json(
                    { error: "An account with this email already exists" },
                    { status: 409 }
                ),
                requestId
            );
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const user = await prisma.user.create({
            data: {
                email,
                password: hashedPassword,
                name: name || email.split("@")[0],
            },
        });

        return attachRequestId(
            NextResponse.json(
                { message: "Account created successfully", userId: user.id },
                { status: 201 }
            ),
            requestId
        );
    } catch (error) {
        logger.error("Registration error", {
            requestId,
            path: request.nextUrl.pathname,
            method: request.method,
            error,
        });
        return attachRequestId(
            NextResponse.json(
                { error: "An error occurred during registration" },
                { status: 500 }
            ),
            requestId
        );
    }
}
