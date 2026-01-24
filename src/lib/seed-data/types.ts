/**
 * Type definitions for comprehensive test data seeding
 */

import type { CategoryCode } from '@/lib/categories';

export type TransactionType = 'SALES_TAX' | 'INCOME_TAX' | 'OTHER';
export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';
export type ReceiptJobStatus = 'QUEUED' | 'PROCESSING' | 'NEEDS_REVIEW' | 'COMPLETED' | 'CONFIRMED' | 'FAILED';
export type RecurringFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

/**
 * Seed transaction definition
 * Uses daysAgo for relative date calculation
 */
export interface SeedTransaction {
  daysAgo: number;
  merchant: string;
  description: string;
  preTax: number;
  taxRate: number;
  type: TransactionType;
  priority?: Priority;
  categoryCode?: CategoryCode;
  isDeductible?: boolean;
}

/**
 * Seed receipt job definition
 * Represents async receipt processing at various stages
 */
export interface SeedReceiptJob {
  daysAgo: number;
  originalName: string;
  mimeType: string;
  fileSize?: number;
  status: ReceiptJobStatus;
  merchant?: string;
  totalAmount?: number;
  taxAmount?: number;
  category?: string;
  categoryCode?: CategoryCode;
  isDeductible?: boolean;
  extractionConfidence?: number;
  ocrConfidence?: number;
  lastError?: string;
  items?: Array<{
    description: string;
    quantity?: number;
    unitPrice?: number;
    total?: number;
  }>;
}

/**
 * Seed recurring transaction definition
 */
export interface SeedRecurringTransaction {
  label: string;
  merchant: string;
  amount: number;
  taxRate: number;
  type: TransactionType;
  frequency: RecurringFrequency;
  dayOfMonth?: number;
  dayOfWeek?: number;
  isActive: boolean;
  categoryCode?: CategoryCode;
  isDeductible?: boolean;
}

/**
 * Seed tax template definition
 */
export interface SeedTaxTemplate {
  label: string;
  merchant?: string;
  taxRate: number;
  type: TransactionType;
  isDefault?: boolean;
}

/**
 * User profile preferences for testing different deduction scenarios
 */
export interface SeedUserProfile {
  isFreelancer: boolean;
  worksFromHome: boolean;
  hasHealthInsurance: boolean;
  country?: string;
  state?: string;
  defaultTaxRate?: number;
}

/**
 * Options for seeding test data
 */
export interface SeedOptions {
  userId: string;
  userProfile?: SeedUserProfile;
  clearExisting?: boolean;
  includeReceipts?: boolean;
  includeRecurring?: boolean;
  includeTemplates?: boolean;
  prefix?: string;
}

/**
 * Result of seeding operation
 */
export interface SeedResult {
  transactions: number;
  receiptJobs: number;
  recurringTransactions: number;
  taxTemplates: number;
  userUpdated: boolean;
}
