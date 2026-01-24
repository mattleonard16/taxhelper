/**
 * Tests for seed data validation
 * Ensures seed data is valid and covers all required patterns
 *
 * Note: These tests only validate the data structures, not the database service.
 * The service is tested via integration tests.
 */

import { describe, it, expect } from 'vitest';
import { SEED_TRANSACTIONS, calculateTotal, calculateTax } from '../transactions';
import { SEED_RECEIPT_JOBS, getReceiptJobStatusCounts } from '../receipt-jobs';
import {
  SEED_RECURRING_TRANSACTIONS,
  SEED_TAX_TEMPLATES,
  getActiveRecurringTransactions,
  calculateMonthlyRecurringCost,
} from '../recurring';
import { CATEGORY_CODES } from '@/lib/categories';

describe('SEED_TRANSACTIONS', () => {
  it('should have at least 40 transactions', () => {
    expect(SEED_TRANSACTIONS.length).toBeGreaterThanOrEqual(40);
  });

  it('should have valid transaction types', () => {
    const validTypes = ['SALES_TAX', 'INCOME_TAX', 'OTHER'];
    SEED_TRANSACTIONS.forEach((tx) => {
      expect(validTypes).toContain(tx.type);
    });
  });

  it('should have positive pre-tax amounts', () => {
    SEED_TRANSACTIONS.forEach((tx) => {
      expect(tx.preTax).toBeGreaterThan(0);
    });
  });

  it('should have non-negative tax rates', () => {
    SEED_TRANSACTIONS.forEach((tx) => {
      expect(tx.taxRate).toBeGreaterThanOrEqual(0);
    });
  });

  it('should have valid category codes when specified', () => {
    const txWithCategory = SEED_TRANSACTIONS.filter((tx) => tx.categoryCode);
    expect(txWithCategory.length).toBeGreaterThan(0);

    txWithCategory.forEach((tx) => {
      expect(CATEGORY_CODES).toContain(tx.categoryCode);
    });
  });

  it('should have valid priority values when specified', () => {
    const validPriorities = ['HIGH', 'MEDIUM', 'LOW'];
    SEED_TRANSACTIONS.forEach((tx) => {
      if (tx.priority) {
        expect(validPriorities).toContain(tx.priority);
      }
    });
  });

  // Insight pattern tests
  describe('insight patterns', () => {
    it('should include quiet leak pattern (3+ same merchant, <$50 each)', () => {
      const merchantCounts = SEED_TRANSACTIONS.reduce(
        (acc, tx) => {
          if (tx.preTax < 50) {
            acc[tx.merchant] = (acc[tx.merchant] || 0) + 1;
          }
          return acc;
        },
        {} as Record<string, number>
      );

      const hasQuietLeak = Object.values(merchantCounts).some((count) => count >= 3);
      expect(hasQuietLeak).toBe(true);
    });

    it('should include tax drag pattern (>9% tax rate)', () => {
      const highTaxTx = SEED_TRANSACTIONS.filter((tx) => tx.taxRate > 0.09);
      expect(highTaxTx.length).toBeGreaterThanOrEqual(2);
    });

    it('should include spike pattern (>$500 single purchase)', () => {
      const spikeTx = SEED_TRANSACTIONS.filter((tx) => tx.preTax > 500);
      expect(spikeTx.length).toBeGreaterThanOrEqual(1);
    });

    it('should include duplicate pattern (same merchant, same day)', () => {
      const byMerchantAndDay = SEED_TRANSACTIONS.reduce(
        (acc, tx) => {
          const key = `${tx.merchant}-${tx.daysAgo}`;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      );

      const hasDuplicate = Object.values(byMerchantAndDay).some((count) => count >= 2);
      expect(hasDuplicate).toBe(true);
    });
  });

  // Category coverage tests
  describe('category coverage', () => {
    it('should include all main category codes', () => {
      const categoriesUsed = new Set(
        SEED_TRANSACTIONS.filter((tx) => tx.categoryCode).map((tx) => tx.categoryCode)
      );

      const requiredCategories = ['MEALS', 'TRAVEL', 'OFFICE', 'UTILITIES', 'SOFTWARE', 'GROCERIES', 'HEALTHCARE', 'OTHER'];
      requiredCategories.forEach((cat) => {
        expect(categoriesUsed.has(cat)).toBe(true);
      });
    });
  });

  // Deductibility coverage
  describe('deductibility', () => {
    it('should include both deductible and non-deductible items', () => {
      const deductible = SEED_TRANSACTIONS.filter((tx) => tx.isDeductible === true);
      const nonDeductible = SEED_TRANSACTIONS.filter((tx) => tx.isDeductible === false);

      expect(deductible.length).toBeGreaterThanOrEqual(10);
      expect(nonDeductible.length).toBeGreaterThanOrEqual(10);
    });
  });

  // Transaction type coverage
  describe('transaction type coverage', () => {
    it('should include SALES_TAX transactions', () => {
      const salesTax = SEED_TRANSACTIONS.filter((tx) => tx.type === 'SALES_TAX');
      expect(salesTax.length).toBeGreaterThanOrEqual(20);
    });

    it('should include INCOME_TAX transactions', () => {
      const incomeTax = SEED_TRANSACTIONS.filter((tx) => tx.type === 'INCOME_TAX');
      expect(incomeTax.length).toBeGreaterThanOrEqual(1);
    });

    it('should include OTHER transactions', () => {
      const other = SEED_TRANSACTIONS.filter((tx) => tx.type === 'OTHER');
      expect(other.length).toBeGreaterThanOrEqual(5);
    });
  });
});

describe('SEED_RECEIPT_JOBS', () => {
  it('should have at least 10 receipt jobs', () => {
    expect(SEED_RECEIPT_JOBS.length).toBeGreaterThanOrEqual(10);
  });

  it('should have all receipt job statuses represented', () => {
    const statusCounts = getReceiptJobStatusCounts();
    const requiredStatuses = ['QUEUED', 'PROCESSING', 'NEEDS_REVIEW', 'COMPLETED', 'CONFIRMED', 'FAILED'];

    requiredStatuses.forEach((status) => {
      expect(statusCounts[status]).toBeGreaterThanOrEqual(1);
    });
  });

  it('should have valid MIME types', () => {
    const validMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
    SEED_RECEIPT_JOBS.forEach((job) => {
      expect(validMimeTypes).toContain(job.mimeType);
    });
  });

  it('should have confidence scores in range [0, 1] when specified', () => {
    SEED_RECEIPT_JOBS.forEach((job) => {
      if (job.extractionConfidence !== undefined) {
        expect(job.extractionConfidence).toBeGreaterThanOrEqual(0);
        expect(job.extractionConfidence).toBeLessThanOrEqual(1);
      }
      if (job.ocrConfidence !== undefined) {
        expect(job.ocrConfidence).toBeGreaterThanOrEqual(0);
        expect(job.ocrConfidence).toBeLessThanOrEqual(1);
      }
    });
  });

  it('should have NEEDS_REVIEW jobs with low confidence', () => {
    const needsReview = SEED_RECEIPT_JOBS.filter((job) => job.status === 'NEEDS_REVIEW');
    needsReview.forEach((job) => {
      if (job.extractionConfidence) {
        expect(job.extractionConfidence).toBeLessThan(0.7);
      }
    });
  });

  it('should have COMPLETED jobs with high confidence', () => {
    const completed = SEED_RECEIPT_JOBS.filter((job) => job.status === 'COMPLETED');
    completed.forEach((job) => {
      if (job.extractionConfidence) {
        expect(job.extractionConfidence).toBeGreaterThanOrEqual(0.8);
      }
    });
  });

  it('should have FAILED jobs with error messages', () => {
    const failed = SEED_RECEIPT_JOBS.filter((job) => job.status === 'FAILED');
    failed.forEach((job) => {
      expect(job.lastError).toBeDefined();
      expect(job.lastError?.length).toBeGreaterThan(0);
    });
  });
});

describe('SEED_RECURRING_TRANSACTIONS', () => {
  it('should have at least 5 recurring transactions', () => {
    expect(SEED_RECURRING_TRANSACTIONS.length).toBeGreaterThanOrEqual(5);
  });

  it('should have valid frequencies', () => {
    const validFrequencies = ['WEEKLY', 'BIWEEKLY', 'MONTHLY'];
    SEED_RECURRING_TRANSACTIONS.forEach((rt) => {
      expect(validFrequencies).toContain(rt.frequency);
    });
  });

  it('should have both active and inactive subscriptions', () => {
    const active = getActiveRecurringTransactions();
    const inactive = SEED_RECURRING_TRANSACTIONS.filter((rt) => !rt.isActive);

    expect(active.length).toBeGreaterThanOrEqual(5);
    expect(inactive.length).toBeGreaterThanOrEqual(1);
  });

  it('should have valid dayOfMonth for monthly transactions', () => {
    const monthly = SEED_RECURRING_TRANSACTIONS.filter((rt) => rt.frequency === 'MONTHLY');
    monthly.forEach((rt) => {
      if (rt.dayOfMonth !== undefined) {
        expect(rt.dayOfMonth).toBeGreaterThanOrEqual(1);
        expect(rt.dayOfMonth).toBeLessThanOrEqual(28);
      }
    });
  });

  it('should calculate monthly recurring cost correctly', () => {
    const cost = calculateMonthlyRecurringCost();
    expect(cost).toBeGreaterThan(0);
    // Should be reasonable monthly cost (less than $5000)
    expect(cost).toBeLessThan(5000);
  });
});

describe('SEED_TAX_TEMPLATES', () => {
  it('should have at least 5 tax templates', () => {
    expect(SEED_TAX_TEMPLATES.length).toBeGreaterThanOrEqual(5);
  });

  it('should have exactly one default template', () => {
    const defaults = SEED_TAX_TEMPLATES.filter((t) => t.isDefault);
    expect(defaults.length).toBe(1);
  });

  it('should have valid tax rates (0 to 0.30)', () => {
    SEED_TAX_TEMPLATES.forEach((t) => {
      expect(t.taxRate).toBeGreaterThanOrEqual(0);
      expect(t.taxRate).toBeLessThanOrEqual(0.30);
    });
  });

  it('should have valid transaction types', () => {
    const validTypes = ['SALES_TAX', 'INCOME_TAX', 'OTHER'];
    SEED_TAX_TEMPLATES.forEach((t) => {
      expect(validTypes).toContain(t.type);
    });
  });
});

describe('helper functions', () => {
  describe('calculateTotal', () => {
    it('should correctly calculate total with tax', () => {
      expect(calculateTotal(100, 0.08625)).toBe(108.63);
      expect(calculateTotal(50, 0)).toBe(50);
      expect(calculateTotal(100, 0.21)).toBe(121);
    });
  });

  describe('calculateTax', () => {
    it('should correctly calculate tax amount', () => {
      expect(calculateTax(100, 0.08625)).toBe(8.63);
      expect(calculateTax(50, 0)).toBe(0);
      expect(calculateTax(100, 0.21)).toBe(21);
    });
  });
});
