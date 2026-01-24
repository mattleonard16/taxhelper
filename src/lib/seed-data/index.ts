/**
 * Comprehensive test data seeding module
 *
 * Provides realistic data for testing all dashboard features:
 * - Transactions with insight patterns (quiet leak, tax drag, spike, duplicate)
 * - Receipt jobs at all processing stages
 * - Recurring transactions and tax templates
 * - User profile configurations for different deduction scenarios
 */

// Types
export type {
  SeedTransaction,
  SeedReceiptJob,
  SeedRecurringTransaction,
  SeedTaxTemplate,
  SeedUserProfile,
  SeedOptions,
  SeedResult,
  TransactionType,
  Priority,
  ReceiptJobStatus,
  RecurringFrequency,
} from './types';

// Data
export { SEED_TRANSACTIONS, calculateTotal, calculateTax } from './transactions';
export { SEED_RECEIPT_JOBS, getReceiptJobsByStatus, getReceiptJobStatusCounts } from './receipt-jobs';
export {
  SEED_RECURRING_TRANSACTIONS,
  SEED_TAX_TEMPLATES,
  getActiveRecurringTransactions,
  calculateMonthlyRecurringCost,
} from './recurring';

// User profiles
export {
  USER_PROFILES,
  FREELANCER_PROFILE,
  EMPLOYEE_PROFILE,
  REMOTE_WORKER_PROFILE,
  GIG_WORKER_PROFILE,
  getUserProfile,
} from './user-profiles';
export type { UserProfileKey } from './user-profiles';

// Service
export { seedTestData, clearTestData, getSeedSummary } from './seed-service';
