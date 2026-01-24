# Product Requirements Document: TaxHelper Core Features v1.0

## Overview

### Vision
Transform TaxHelper into a delightful, efficient expense tracking application by shipping five interconnected features that establish user activation, enable power-user workflows, and automate repetitive categorization tasks.

### Release Strategy
Ship all 5 features together as a single coordinated release. All features should be developed in parallel where possible and integration-tested as a complete experience before launch.

### Tech Stack Context
- **Auth**: NextAuth + Prisma (credentials email/password, optional Google OAuth)
- **UI**: shadcn/ui + Tailwind CSS
- **Database**: Prisma ORM (Postgres assumed)
- **Search**: Start with Prisma full-text, API designed for future migration to Algolia/Meilisearch

---

## Feature 1: Guided Onboarding + First-Run Checklist

### Problem Statement
New users don't understand the core value loop (import → categorize → insight → export) and abandon before experiencing "aha" moments.

### Solution
A dismissible dashboard card with a progress checklist that guides users through 5 key activation steps, with optional demo data for exploration.

### User Stories

**US-1.1: Checklist UI Component**
- As a new user, I see a dashboard card showing my onboarding progress (e.g., "2 of 5 complete")
- Card displays 5 steps with checkmarks, current step highlighted
- Card can be minimized but remains accessible until all steps complete
- Card can be permanently dismissed via "Skip setup" action
- Acceptance Criteria:
  - Progress persists per user in database (`user.onboardingProgress` JSON field)
  - Minimized state persists across sessions
  - Dismissed state is permanent but reversible from Settings

**US-1.2: Define Activation Steps**
- The 5 "aha" steps are:
  1. Add your first transaction (manual or import)
  2. Upload a receipt
  3. Categorize a transaction
  4. View an insight (dashboard summary or report)
  5. Export data (CSV/PDF)
- Each step links directly to the relevant action/page
- Acceptance Criteria:
  - Clicking a step deep-links to the appropriate UI with contextual guidance
  - Steps auto-complete when user performs the action anywhere in app

**US-1.3: Demo Data Option**
- As a new user, I can click "Load sample data" to populate my account with ~20 realistic transactions and 5 receipts
- Demo data is clearly labeled (e.g., badge or different styling)
- "Reset demo" action in Settings clears all demo data
- Acceptance Criteria:
  - Demo data covers multiple categories, date ranges, and matched/unmatched receipts
  - Demo data does not interfere with real data if user adds both
  - Reset action requires confirmation modal

**US-1.4: Empty States with CTAs**
- As a user viewing an empty transactions list, I see a friendly empty state with "Add your first transaction" button
- Empty states exist for: Transactions, Receipts, Insights, Rules
- Each empty state links to the relevant action and references onboarding if incomplete
- Acceptance Criteria:
  - Empty states use consistent illustration/icon style
  - Primary CTA button matches the onboarding step action

### Dependencies
- User model must support `onboardingProgress` field
- Demo data seed script needed

---

## Feature 2: Universal Search + Command Palette

### Problem Statement
Users can't quickly find transactions, receipts, or navigate to actions without clicking through multiple pages.

### Solution
A `Cmd+K` command palette that searches across all entities and provides quick actions.

### User Stories

**US-2.1: Search API Endpoint**
- As a developer, I can call `GET /api/search?q=starbucks&types=transactions,receipts,insights` 
- Endpoint returns unified results with type, title, subtitle, and link
- Results are ranked by relevance (exact match > starts with > contains)
- Acceptance Criteria:
  - Searches transactions (merchant, description, amount, category)
  - Searches receipts (merchant, filename, extracted text)
  - Searches insights/reports by title
  - Response < 200ms for typical queries
  - API designed with abstraction layer for future search provider swap

**US-2.2: Command Palette UI**
- As a user, I press `Cmd/Ctrl + K` to open a centered modal palette
- Palette shows search input with placeholder "Search or type a command..."
- Recent searches appear below input when empty
- Results grouped by type (Transactions, Receipts, Actions)
- Acceptance Criteria:
  - Opens/closes with `Cmd+K` or `Escape`
  - Arrow keys navigate results, Enter selects
  - Clicking outside closes palette
  - Uses shadcn/ui Dialog + Command components

**US-2.3: Quick Actions**
- Typing ">" switches to actions mode showing:
  - "New transaction" → opens quick-add modal
  - "Upload receipt" → opens file picker
  - "Export transactions" → opens export dialog
  - "Go to [page]" → navigation shortcuts
- Acceptance Criteria:
  - Actions are filterable by typing (e.g., ">export")
  - Actions show keyboard shortcuts where applicable
  - Most-used actions appear first (based on telemetry)

**US-2.4: Telemetry**
- Track: searches performed, results clicked, "no results" queries, actions used
- Surface "no results" patterns in admin/analytics for improvement
- Acceptance Criteria:
  - Events logged with user ID, query, result count, selected result
  - Privacy-respecting (no PII in analytics beyond user ID)

### Dependencies
- Requires transactions, receipts tables to exist
- Consider debouncing search input (300ms)

---

## Feature 3: Quick-Add Transaction (1-Minute Entry)

### Problem Statement
Adding a transaction requires too many clicks and fields, discouraging users from logging expenses in the moment.

### Solution
A minimal modal/sheet with smart defaults that gets a transaction logged in under 60 seconds.

### User Stories

**US-3.1: Quick-Add Modal UI**
- As a user, I can open a minimal form via:
  - "+" button in header
  - Command palette action
  - Keyboard shortcut `Cmd+N`
- Form fields: Amount (required), Merchant (required), Date, Category, Type (expense/income)
- Acceptance Criteria:
  - Uses shadcn/ui Sheet component (slides from right)
  - Amount field auto-focuses on open
  - Form submits with `Cmd+Enter`

**US-3.2: Smart Defaults**
- Date defaults to today
- Category suggests based on merchant name (if previously used)
- Merchant shows autocomplete from previous merchants
- Type defaults to "expense" (most common)
- Acceptance Criteria:
  - Merchant autocomplete queries last 50 unique merchants
  - Category inference uses simple merchant → category lookup table
  - All defaults are editable

**US-3.3: Inline Validation**
- Amount must be positive number
- Merchant required, min 2 characters
- Date cannot be in the future (warning, not blocking)
- Acceptance Criteria:
  - Errors appear inline below fields
  - Submit button disabled until required fields valid
  - Uses react-hook-form + zod validation

**US-3.4: Add Another + Undo**
- After successful save, show toast with "Add another" button
- Toast includes "Undo" that deletes the just-created transaction
- "Add another" reopens modal with date preserved, other fields cleared
- Acceptance Criteria:
  - Toast auto-dismisses after 5 seconds
  - Undo available for 10 seconds after creation
  - "Add another" preserves date and type

### Dependencies
- Transaction create API endpoint
- Merchant history query endpoint

---

## Feature 4: Receipts → Transactions Matching

### Problem Statement
Users upload receipts and manually hunt for matching transactions, or forget to attach them entirely.

### Solution
Intelligent matching suggestions with a receipts inbox showing one-click attachment and conflict resolution.

### User Stories

**US-4.1: Receipt Ingestion (Multi-Method)**
- As a user, I can add receipts via:
  - Drag/drop or file picker upload
  - Email forwarding to `receipts@[app-domain]` (future phase)
  - Mobile camera capture (responsive file input with `capture="environment"`)
- Acceptance Criteria:
  - Supports JPG, PNG, PDF, HEIC
  - Files uploaded to cloud storage (S3/Cloudflare R2)
  - OCR extraction runs async after upload

**US-4.2: OCR Data Extraction**
- Extract from receipt images: amount, date, merchant name, line items, tax amount, payment method
- Store extracted data as structured JSON on receipt record
- Confidence score per field (high/medium/low)
- Acceptance Criteria:
  - Use OCR service (e.g., Google Vision, AWS Textract, or open-source)
  - Extraction completes within 30 seconds
  - Failed extraction marked for manual entry

**US-4.3: Matching Algorithm**
- Match receipts to transactions based on:
  - Amount: exact match or within 5%
  - Date: same day or ±3 days
  - Merchant: fuzzy string match (Levenshtein distance ≤ 3)
- Calculate confidence score: High (all match), Medium (2 of 3), Low (1 of 3)
- Acceptance Criteria:
  - Returns top 3 candidate transactions per receipt
  - No match returns empty (receipt stays unmatched)
  - Algorithm runs on receipt upload and on new transaction creation

**US-4.4: Receipts Inbox UI**
- Dedicated "Receipts" page showing:
  - Unmatched receipts with suggested transaction matches
  - One-click "Attach" button for high-confidence matches
  - "No match found - create transaction" action
- Acceptance Criteria:
  - List sortable by date uploaded, confidence
  - Receipt thumbnail preview on hover
  - Bulk attach for multiple high-confidence matches

**US-4.5: Duplicate Detection + Conflict Resolution**
- When attaching, detect if transaction already has a receipt
- Show modal: "Keep both receipts" / "Replace existing" / "Cancel"
- Detect duplicate receipts (same file hash or OCR content match)
- Acceptance Criteria:
  - Duplicate receipt warning shown before upload completes
  - User can proceed with duplicate or cancel
  - Conflict resolution logged for audit

**US-4.6: Needs Review Queue**
- Low-confidence matches go to "Needs Review" tab
- Shows receipt + suggested match side-by-side for manual verification
- Quick actions: Confirm match, Reject (return to unmatched), Edit transaction
- Acceptance Criteria:
  - Badge count on "Needs Review" tab
  - Keyboard shortcuts: Y (confirm), N (reject), E (edit)

### Dependencies
- Receipt model with OCR data fields
- Cloud storage configuration
- OCR service integration

---

## Feature 5: Bulk Edit + Categorization Rules (Automation)

### Problem Statement
Categorizing transactions one-by-one is tedious, and users repeat the same categorization decisions for recurring merchants.

### Solution
Bulk selection with batch actions, plus a rule engine that automates categorization for new and existing transactions.

### User Stories

**US-5.1: Bulk Selection UX**
- As a user, I can select multiple transactions via:
  - Checkbox on each row
  - "Select all on page" / "Select all matching filter"
  - Shift+click for range selection
- Selection count shown in floating action bar
- Acceptance Criteria:
  - Selection persists across pagination
  - Clear selection button in action bar
  - Max selection: 500 transactions (warn if filter matches more)

**US-5.2: Bulk Actions Bar**
- Floating bar appears when selection > 0
- Actions: Set category, Set type, Add tags, Delete, Export selected
- Confirmation modal for destructive actions (delete)
- Acceptance Criteria:
  - Bar fixed to bottom of viewport
  - Shows count: "3 transactions selected"
  - Actions complete with progress indicator for large batches

**US-5.3: Create Categorization Rules**
- As a user, I can create rules like:
  - "When merchant contains 'Starbucks' → Category: Food & Drink"
  - "When amount > $500 → Type: Business Expense"
- Rule conditions: merchant (contains/equals/regex), amount (>, <, =, range), description
- Acceptance Criteria:
  - Rules UI in Settings > Automation
  - Rule builder with dropdowns (no raw input for conditions)
  - Rules have priority order (drag to reorder)

**US-5.4: System Default Rules + User Override**
- System provides default rules (e.g., "Amazon" → Shopping)
- Users can disable defaults or create overrides
- User rules take priority over system rules
- Acceptance Criteria:
  - System rules marked with badge
  - Toggle to enable/disable each system rule
  - User rules listed separately, always run first

**US-5.5: Rule Preview**
- Before saving a rule, show preview: "This rule will apply to 23 existing transactions"
- List first 5 affected transactions
- Acceptance Criteria:
  - Preview updates as rule conditions change
  - "View all affected" expands full list

**US-5.6: Backfill Mode Selection**
- When creating rule, user chooses:
  - Apply to new transactions only
  - Apply to all existing + new (aggressive)
  - Apply to existing, but queue conflicts for review (conservative)
- Acceptance Criteria:
  - Radio button selection with descriptions
  - Conservative mode creates "pending" changes in review queue

**US-5.7: Rule Engine Execution**
- Rules run on:
  - New transaction creation
  - Transaction import
  - Manual "Apply rules" action
- Acceptance Criteria:
  - Rules execute in priority order, first match wins
  - Execution < 1 second for up to 1000 transactions

**US-5.8: Audit Trail + Rollback**
- All rule applications logged: rule ID, transaction ID, old value, new value, timestamp
- "Rule History" view shows recent applications
- "Undo last rule apply" reverts batch of changes
- Acceptance Criteria:
  - Audit log retained for 90 days
  - Rollback available for 7 days after application
  - Rollback is all-or-nothing per rule execution batch

### Dependencies
- Rules table in database
- Audit log table
- Background job system for large backfills

---

## Data Model Additions

```
User
  - onboardingProgress: JSON { step1: boolean, step2: boolean, ... }
  - onboardingDismissed: boolean
  - onboardingMinimized: boolean

Receipt
  - id, userId, fileUrl, fileName, fileHash
  - ocrData: JSON { amount, date, merchant, lineItems, taxAmount, paymentMethod }
  - ocrConfidence: JSON { amount: string, date: string, ... }
  - status: enum (processing, ready, failed)
  - transactionId: nullable FK
  - createdAt, updatedAt

CategorizationRule
  - id, userId (null for system rules)
  - name, conditions: JSON, action: JSON
  - priority: int
  - isSystemRule: boolean
  - isEnabled: boolean
  - createdAt, updatedAt

RuleAuditLog
  - id, ruleId, transactionId, userId
  - oldValue: JSON, newValue: JSON
  - appliedAt
  - batchId: string (groups related applications)

SearchTelemetry
  - id, userId, query, resultCount
  - selectedResultType, selectedResultId
  - actionUsed, timestamp
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/search` | Universal search |
| POST | `/api/transactions/quick` | Quick-add transaction |
| GET | `/api/transactions/merchants` | Merchant autocomplete |
| POST | `/api/receipts` | Upload receipt |
| GET | `/api/receipts/inbox` | Receipts with match suggestions |
| POST | `/api/receipts/:id/attach` | Attach receipt to transaction |
| GET | `/api/rules` | List categorization rules |
| POST | `/api/rules` | Create rule |
| PUT | `/api/rules/:id` | Update rule |
| DELETE | `/api/rules/:id` | Delete rule |
| POST | `/api/rules/:id/preview` | Preview rule impact |
| POST | `/api/rules/:id/apply` | Apply rule to existing |
| POST | `/api/rules/:id/rollback` | Rollback rule application |
| GET | `/api/onboarding` | Get onboarding progress |
| PUT | `/api/onboarding` | Update onboarding progress |
| POST | `/api/onboarding/demo` | Load demo data |
| DELETE | `/api/onboarding/demo` | Reset demo data |

---

## Non-Functional Requirements

- **Performance**: Search < 200ms, Quick-add submit < 500ms, OCR < 30s
- **Accessibility**: WCAG 2.1 AA compliance, full keyboard navigation
- **Mobile**: Responsive design, touch-friendly targets (44px min)
- **Security**: All endpoints authenticated, user data isolation enforced

---

## Success Metrics

| Metric | Target |
|--------|--------|
| Onboarding completion rate | > 60% complete all 5 steps |
| Quick-add usage | > 40% of transactions via quick-add |
| Receipt match acceptance | > 70% one-click attach rate |
| Rule adoption | > 30% of users create at least one rule |
| Command palette usage | > 20% weekly active users |

---

## Out of Scope (Future Considerations)

- Email receipt forwarding (requires email infrastructure)
- AI-powered categorization suggestions (ML model training)
- Multi-currency support
- Team/shared workspaces
- Mobile native apps