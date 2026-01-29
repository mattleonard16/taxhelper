# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Development
npm run dev              # Start development server (localhost:3000)
npm run build            # Build for production (runs prisma generate first)
npm run lint             # ESLint

# Testing
npm test                 # Run all tests (vitest)
npm run test:watch       # Watch mode
npm run test:coverage    # With coverage report
npx vitest src/lib/insights  # Run tests in a specific directory

# Database
npx prisma db push       # Sync schema to database
npx prisma generate      # Regenerate Prisma client
npx prisma studio        # Open database GUI
```

## Architecture

### Tech Stack
- **Next.js 16** (App Router) with TypeScript
- **Prisma** ORM with Neon serverless Postgres
- **NextAuth.js** for authentication
- **Tailwind CSS v4** + shadcn/ui components
- **Recharts** for data visualization
- **Vitest** for testing, **Playwright** for E2E

### Route Structure
- `src/app/(app)/` - Authenticated pages (dashboard, transactions, insights, receipts, etc.)
- `src/app/api/` - API routes following REST conventions
- `src/app/auth/` - Public auth pages (signin, signup, error)

### Key Library Modules

**`src/lib/insights/`** - AI-powered spending analysis
- `quiet-leaks.ts` - Detects small recurring charges
- `tax-drag.ts` - Identifies high-tax merchants
- `spikes.ts` - Flags unusual spending
- `deductions.ts` - Suggests tax deductions
- Uses repository pattern with caching (`cache-policy.ts`)

**`src/lib/receipt/`** - Receipt processing pipeline
- `receipt-job-worker.ts` - Async job processor
- `receipt-llm.ts` - LLM extraction with circuit breaker
- `receipt-validation.ts` - Magic byte validation for uploads
- Jobs flow: QUEUED → PROCESSING → NEEDS_REVIEW/COMPLETED → CONFIRMED

**`src/lib/deductions/`** - Tax deduction rules engine
- `rules-engine.ts` - Evaluates transactions against deduction rules
- `rules.ts` - Deduction rule definitions by category

**`src/lib/llm/`** - LLM infrastructure
- `circuit-breaker.ts` - Prevents cascade failures
- `cost-tracker.ts` - Tracks API costs per user
- `rate-limiter.ts` - Request throttling

### Data Flow
1. User uploads receipt → `ReceiptJob` created (QUEUED)
2. Worker processes via LLM → extracts merchant, amounts, category
3. User confirms → `Transaction` created, job marked CONFIRMED
4. Insights engine analyzes transactions → generates `Insight` records

### API Utilities
- `src/lib/api-utils.ts` - `getAuthUser()`, `ApiErrors.*`, request ID tracking
- `src/lib/rate-limit.ts` - Upstash-based rate limiting
- `src/lib/schemas.ts` - Zod validation schemas
- `src/lib/fetch-utils.ts` - Timeout-aware fetch wrapper

### Dashboard Components
Located in `src/components/dashboard/`:
- Uses "retro-futuristic" design system (amber/green phosphor theme)
- Motion animations via `motion/react` (Framer Motion)
- Retro utilities in `src/lib/retro-animations.ts`

### Testing Patterns
- Tests co-located in `__tests__/` directories
- API tests mock Prisma client
- Component tests use Testing Library
- Vitest globals enabled (no imports needed for `describe`, `it`, `expect`)

## Environment Variables

Required:
- `DATABASE_URL` - Neon Postgres connection string
- `NEXTAUTH_SECRET` - Auth encryption key
- `OPENAI_API_KEY` - For receipt extraction

Development auth (enables dev login button):
- `ENABLE_DEV_LOGIN=true`
- `DEV_LOGIN_EMAIL=dev@taxhelper.app`
- `DEV_LOGIN_PASSWORD=devmode123`

## Project Notes

### Current Priorities
1. NPM vulnerabilities in prisma dev dependencies (non-production)

### Recent Work
- SELECT clause optimizations for recurring, templates, and export API routes
- Password validation: 12 char minimum
- Magic byte validation for file uploads
- Reports route uses Prisma `aggregate()`
- Circuit breaker for LLM stability
