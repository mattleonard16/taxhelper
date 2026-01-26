# Contributing to TaxHelper

This guide covers development workflow, environment setup, and testing procedures.

## Prerequisites

- Node.js >= 20.9.0
- PostgreSQL database (Neon serverless recommended)
- OpenAI API key (for receipt extraction)

## Environment Setup

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and configure:
   ```bash
   cp .env.example .env.local
   ```

3. Set up the database:
   ```bash
   npx prisma db push
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string |
| `NEXTAUTH_URL` | Yes | Application URL (http://localhost:3000 for dev) |
| `NEXTAUTH_SECRET` | Yes | Auth encryption key (generate with `openssl rand -base64 32`) |
| `OPENAI_API_KEY` | Yes | OpenAI API key for receipt OCR/extraction |
| `GOOGLE_CLIENT_ID` | No | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | No | Google OAuth client secret |
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis URL for rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis token |
| `SMTP_HOST` | No | SMTP server for email notifications |
| `SMTP_PORT` | No | SMTP port |
| `SMTP_USER` | No | SMTP username |
| `SMTP_PASS` | No | SMTP password |
| `EMAIL_FROM` | No | From address for emails |
| `INSIGHT_CACHE_TTL_SECONDS` | No | Cache TTL (default: 6h prod, 1h dev) |

### Development Auth

For local development, enable the dev login button:
```env
ENABLE_DEV_LOGIN=true
DEV_LOGIN_EMAIL=dev@taxhelper.app
DEV_LOGIN_PASSWORD=devmode123
```

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Next.js development server on localhost:3000 |
| `npm run build` | Generate Prisma client and build for production |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run all Vitest unit/integration tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage report |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run test:e2e:dev` | Run E2E tests against dev server |
| `npm run cron:receipts` | Process queued receipt jobs |

## Development Workflow

### Making Changes

1. Create a feature branch from `main`
2. Make changes following the coding standards
3. Write tests (aim for 80%+ coverage)
4. Run the test suite: `npm test`
5. Run the linter: `npm run lint`
6. Verify the build: `npm run build`
7. Submit a pull request

### Database Changes

When modifying `prisma/schema.prisma`:

1. Make schema changes
2. Push to development database:
   ```bash
   npx prisma db push
   ```
3. Regenerate client:
   ```bash
   npx prisma generate
   ```
4. For production migrations, use `npx prisma migrate`

### Testing Procedures

#### Unit Tests
```bash
# Run all tests
npm test

# Run specific test file
npx vitest src/lib/insights

# Run with coverage
npm run test:coverage
```

#### E2E Tests
```bash
# Against production build
npm run test:e2e

# Against dev server (faster iteration)
npm run test:e2e:dev
```

### Code Style

- Use TypeScript strictly
- Prefer immutable patterns (spread, map/filter/reduce)
- Keep files under 800 lines
- Keep functions under 50 lines
- Use Zod for input validation
- Handle errors comprehensively

## Project Structure

```
src/
├── app/              # Next.js App Router
│   ├── (app)/        # Authenticated pages
│   ├── api/          # API routes
│   └── auth/         # Auth pages
├── components/       # React components
├── hooks/            # Custom React hooks
├── lib/              # Core business logic
│   ├── deductions/   # Deduction rules engine
│   ├── insights/     # AI-powered insights
│   ├── receipt/      # Receipt processing
│   └── tax-estimation/ # Quarterly tax calculations
└── types/            # TypeScript types
```
