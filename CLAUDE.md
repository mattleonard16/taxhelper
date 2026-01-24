# Claude Code Session Notes

This document tracks changes and additions made during Claude Code sessions.

## Recent Changes

### Comprehensive Test Data Seeding System

A complete test data seeding module was added for populating the dashboard with realistic data for development and testing.

#### Location
```text
src/lib/seed-data/
├── index.ts              # Central exports
├── types.ts              # TypeScript interfaces
├── transactions.ts       # 50+ transaction definitions
├── receipt-jobs.ts       # Receipt jobs at all statuses
├── recurring.ts          # Recurring transactions & tax templates
├── user-profiles.ts      # User profile configurations
├── seed-service.ts       # Database seeding orchestration
└── __tests__/
    └── seed-data.test.ts # 33 validation tests

src/app/api/seed/comprehensive/
└── route.ts              # API endpoint (POST, GET, DELETE)
```

#### Usage

```bash
# Seed all data (requires ENABLE_DEV_ROUTES=true)
POST /api/seed/comprehensive
Body: { "profile": "freelancer", "clearExisting": true }

# Available profiles: freelancer, employee, remoteWorker, gigWorker

# Check seeded data summary
GET /api/seed/comprehensive

# Clear seeded data
DELETE /api/seed/comprehensive?prefix=[TEST]
```

#### Data Coverage

| Type | Count | Features |
|------|-------|----------|
| Transactions | 50+ | All categories, insight patterns |
| Receipt Jobs | 12 | All 6 statuses (QUEUED → CONFIRMED/FAILED) |
| Recurring | 9 | WEEKLY, BIWEEKLY, MONTHLY frequencies |
| Tax Templates | 7 | Various tax scenarios |

#### Insight Patterns Included
- **Quiet Leak**: 5 Starbucks + 3 DoorDash purchases
- **Tax Drag**: High-tax purchases (21% alcohol)
- **Spike**: Large purchases ($1000+)
- **Duplicate**: Same merchant, same day

### Circuit Breaker Integration

The LLM circuit breaker (`src/lib/llm/circuit-breaker.ts`) is now integrated into receipt extraction:

```typescript
// src/lib/receipt/receipt-llm.ts
const result = await withCircuitBreaker(
    provider.name,
    () => withRetry(/* ... */)
);
```

This provides fail-fast behavior when LLM providers are unavailable.

**Note**: Circuit state is stored in-memory and won't persist across serverless cold starts. For distributed circuit breaking, consider Redis-backed state.

### Dead Code Removed

The following files were removed as they were superseded by the new seed-data system:

- `prisma/seed.ts` - Old basic seeding
- `scripts/seed-demo-data.ts` - Old demo data script
- `scripts/check-users.js` - Compiled JS artifact
- `src/app/api/dev/seed/route.ts` - Replaced by `/api/seed/comprehensive`

## Development Setup

### Environment Variables for Seeding

```env
# Required to enable dev routes including seeding
ENABLE_DEV_ROUTES=true
```

### Running Tests

```bash
# Run seed data validation tests
npm test -- src/lib/seed-data

# Run all tests
npm test
```

## API Endpoints Added

### Seed API (`/api/seed/comprehensive`)

| Method | Description |
|--------|-------------|
| POST | Seed comprehensive test data |
| GET | Get summary of seeded data |
| DELETE | Clear seeded data |

**Security**: Protected by `ENABLE_DEV_ROUTES=true` and disabled in production.

## Code Patterns

### Prisma JSON Fields

For nullable JSON fields, use Prisma's special values:

```typescript
import { Prisma } from '@prisma/client';

// Correct
items: data.items ? (data.items as Prisma.InputJsonValue) : Prisma.JsonNull

// Incorrect (causes TypeScript error)
items: data.items ? JSON.stringify(data.items) : null
```

### Error Logging

Sanitize error objects in logs to avoid leaking stack traces:

```typescript
// Correct
logger.error('Operation failed', { message: (error as Error)?.message });

// Avoid
logger.error('Operation failed', { error });
```

### BIWEEKLY Scheduling

Use epoch-based parity for biweekly calculations:

```typescript
const anchorDate = new Date(0); // Unix epoch
const msPerWeek = 7 * 24 * 60 * 60 * 1000;
const weeksSinceAnchor = Math.floor((candidateDate.getTime() - anchorDate.getTime()) / msPerWeek);

if (weeksSinceAnchor % 2 !== 0) {
    candidateDate.setDate(candidateDate.getDate() + 7);
}
```

## File Reference

### Key Files Modified

- `src/lib/receipt/receipt-llm.ts` - Circuit breaker integration
- `src/lib/llm/circuit-breaker.ts` - Serverless documentation added
- `src/hooks/use-dashboard-data.ts` - Fixed parameter mutation

### Key Files Added

- `src/lib/seed-data/*` - Complete seeding system
- `src/app/api/seed/comprehensive/route.ts` - Seeding API
