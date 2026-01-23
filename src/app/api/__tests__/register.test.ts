// @vitest-environment node

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

// Mock prisma
vi.mock('@/lib/prisma', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(),
            create: vi.fn(),
        },
    },
}));

// Mock bcrypt
vi.mock('bcrypt', () => ({
    default: {
        hash: vi.fn().mockResolvedValue('hashed_password'),
    },
}));

describe('Registration API', () => {
    let POST: typeof import('../auth/register/route').POST;
    let prismaUser: { findUnique: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> };

    beforeEach(async () => {
        vi.clearAllMocks();
        ({ POST } = await import('../auth/register/route'));
        const { prisma } = await import('@/lib/prisma');
        prismaUser = (prisma as unknown as { user: typeof prismaUser }).user;
    });

    it('rejects passwords shorter than 12 characters', async () => {
        const request = new NextRequest('http://localhost/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                email: 'test@example.com',
                password: 'short123', // 8 characters - too short
            }),
        });

        const response = await POST(request);
        expect(response.status).toBe(400);

        const json = await response.json();
        expect(json.error).toContain('12 characters');
    });

    it('rejects invalid email addresses', async () => {
        const request = new NextRequest('http://localhost/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                email: 'not-an-email',
                password: 'securepassword123',
            }),
        });

        const response = await POST(request);
        expect(response.status).toBe(400);

        const json = await response.json();
        expect(json.error).toContain('email');
    });

    it('accepts valid registration with 12+ character password', async () => {
        prismaUser.findUnique.mockResolvedValue(null); // No existing user
        prismaUser.create.mockResolvedValue({
            id: 'user_123',
            email: 'test@example.com',
            name: 'test',
        });

        const request = new NextRequest('http://localhost/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                email: 'test@example.com',
                password: 'securepassword123', // 17 characters - valid
                name: 'Test User',
            }),
        });

        const response = await POST(request);
        expect(response.status).toBe(201);

        const json = await response.json();
        expect(json.message).toBe('Account created successfully');
    });

    it('rejects duplicate email addresses', async () => {
        prismaUser.findUnique.mockResolvedValue({ id: 'existing_user' });

        const request = new NextRequest('http://localhost/api/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                email: 'existing@example.com',
                password: 'securepassword123',
            }),
        });

        const response = await POST(request);
        expect(response.status).toBe(409);

        const json = await response.json();
        expect(json.error).toContain('already exists');
    });
});
