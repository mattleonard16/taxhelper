/**
 * Seed service for comprehensive test data insertion
 * Orchestrates seeding of all data types into the database
 */

import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { SEED_TRANSACTIONS, calculateTotal, calculateTax } from './transactions';
import { SEED_RECEIPT_JOBS } from './receipt-jobs';
import { SEED_RECURRING_TRANSACTIONS, SEED_TAX_TEMPLATES } from './recurring';
import { getUserProfile } from './user-profiles';
import { CATEGORY_LABELS } from '@/lib/categories';
import type { SeedOptions, SeedResult, SeedUserProfile } from './types';

const DEFAULT_PREFIX = '[TEST]';

/**
 * Seed comprehensive test data for a user
 */
export async function seedTestData(options: SeedOptions): Promise<SeedResult> {
  const {
    userId,
    userProfile,
    clearExisting = false,
    includeReceipts = true,
    includeRecurring = true,
    includeTemplates = true,
    prefix = DEFAULT_PREFIX,
  } = options;

  const profile = userProfile || getUserProfile('freelancer');

  // Clear existing data if requested
  if (clearExisting) {
    await clearTestData(userId, prefix);
  }

  // Update user profile
  const userUpdated = await updateUserProfile(userId, profile);

  // Seed transactions
  const transactions = await seedTransactions(userId, prefix);

  // Seed receipt jobs
  let receiptJobs = 0;
  if (includeReceipts) {
    receiptJobs = await seedReceiptJobs(userId);
  }

  // Seed recurring transactions
  let recurringTransactions = 0;
  if (includeRecurring) {
    recurringTransactions = await seedRecurringTransactions(userId, prefix);
  }

  // Seed tax templates
  let taxTemplates = 0;
  if (includeTemplates) {
    taxTemplates = await seedTaxTemplates(userId);
  }

  return {
    transactions,
    receiptJobs,
    recurringTransactions,
    taxTemplates,
    userUpdated,
  };
}

/**
 * Clear test data with given prefix
 */
export async function clearTestData(userId: string, prefix: string = DEFAULT_PREFIX): Promise<void> {
  // Delete transactions with prefix
  await prisma.transaction.deleteMany({
    where: {
      userId,
      description: { startsWith: prefix },
    },
  });

  // Delete receipt jobs (all for user, as they don't have prefix)
  await prisma.receiptJob.deleteMany({
    where: { userId },
  });

  // Delete recurring transactions with prefix
  await prisma.recurringTransaction.deleteMany({
    where: {
      userId,
      label: { startsWith: prefix },
    },
  });

  // Delete tax templates (all for user)
  await prisma.taxTemplate.deleteMany({
    where: { userId },
  });
}

/**
 * Update user profile preferences
 */
async function updateUserProfile(userId: string, profile: SeedUserProfile): Promise<boolean> {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: {
        isFreelancer: profile.isFreelancer,
        worksFromHome: profile.worksFromHome,
        hasHealthInsurance: profile.hasHealthInsurance,
        country: profile.country,
        state: profile.state,
        defaultTaxRate: profile.defaultTaxRate ? (profile.defaultTaxRate) : undefined,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Seed transactions from predefined data
 */
async function seedTransactions(userId: string, prefix: string): Promise<number> {
  const now = new Date();

  const transactionsToCreate = SEED_TRANSACTIONS.map((t) => {
    const date = new Date(now);
    date.setDate(date.getDate() - t.daysAgo);
    date.setHours(12, 0, 0, 0); // Noon to avoid timezone issues

    const totalAmount = calculateTotal(t.preTax, t.taxRate);
    const taxAmount = calculateTax(t.preTax, t.taxRate);

    return {
      userId,
      date,
      type: t.type,
      description: `${prefix} ${t.description}`,
      merchant: t.merchant,
      totalAmount: (totalAmount),
      taxAmount: (taxAmount),
      currency: 'USD',
      category: t.categoryCode ? CATEGORY_LABELS[t.categoryCode] : null,
      categoryCode: t.categoryCode || null,
      isDeductible: t.isDeductible || false,
      priority: t.priority || 'MEDIUM',
    };
  });

  await prisma.transaction.createMany({
    data: transactionsToCreate,
  });

  return transactionsToCreate.length;
}

/**
 * Seed receipt jobs from predefined data
 */
async function seedReceiptJobs(userId: string): Promise<number> {
  const now = new Date();

  const jobsToCreate = SEED_RECEIPT_JOBS.map((job) => {
    const createdAt = new Date(now);
    createdAt.setDate(createdAt.getDate() - job.daysAgo);

    return {
      userId,
      status: job.status,
      originalName: job.originalName,
      mimeType: job.mimeType,
      fileSize: job.fileSize || 500000,
      storagePath: `/uploads/${userId}/${Date.now()}_${job.originalName}`,
      merchant: job.merchant || null,
      date: job.merchant ? createdAt : null,
      totalAmount: job.totalAmount ? (job.totalAmount) : null,
      taxAmount: job.taxAmount ? (job.taxAmount) : null,
      items: job.items ? (job.items as Prisma.InputJsonValue) : Prisma.JsonNull,
      category: job.category || null,
      categoryCode: job.categoryCode || null,
      isDeductible: job.isDeductible || false,
      extractionConfidence: job.extractionConfidence || null,
      ocrConfidence: job.ocrConfidence || null,
      lastError: job.lastError || null,
      attempts: job.status === 'FAILED' ? 3 : job.status === 'PROCESSING' ? 1 : 0,
      processedAt: ['COMPLETED', 'CONFIRMED', 'NEEDS_REVIEW'].includes(job.status) ? createdAt : null,
      createdAt,
    };
  });

  await prisma.receiptJob.createMany({
    data: jobsToCreate,
  });

  return jobsToCreate.length;
}

/**
 * Seed recurring transactions from predefined data
 */
async function seedRecurringTransactions(userId: string, prefix: string): Promise<number> {
  const now = new Date();

  const recurringToCreate = SEED_RECURRING_TRANSACTIONS.map((r) => {
    // Calculate next run date based on frequency
    const nextRunDate = new Date(now);
    if (r.frequency === 'MONTHLY' && r.dayOfMonth) {
      nextRunDate.setDate(r.dayOfMonth);
      if (nextRunDate <= now) {
        nextRunDate.setMonth(nextRunDate.getMonth() + 1);
      }
    } else if (r.frequency === 'WEEKLY') {
      const daysUntilNext = r.dayOfWeek !== undefined
        ? (r.dayOfWeek - now.getDay() + 7) % 7 || 7
        : 7;
      nextRunDate.setDate(now.getDate() + daysUntilNext);
    } else if (r.frequency === 'BIWEEKLY') {
      // Calculate candidate next occurrence (same day of week)
      const daysUntilNext = r.dayOfWeek !== undefined
        ? (r.dayOfWeek - now.getDay() + 7) % 7 || 7
        : 7;
      const candidateDate = new Date(now);
      candidateDate.setDate(now.getDate() + daysUntilNext);

      // Use an anchor date to determine biweekly parity (epoch start works as consistent anchor)
      const anchorDate = new Date(0); // Unix epoch as stable anchor
      const msPerWeek = 7 * 24 * 60 * 60 * 1000;
      const weeksSinceAnchor = Math.floor((candidateDate.getTime() - anchorDate.getTime()) / msPerWeek);

      // If on odd week, advance by one week to land on even week (biweekly pattern)
      if (weeksSinceAnchor % 2 !== 0) {
        candidateDate.setDate(candidateDate.getDate() + 7);
      }

      nextRunDate.setTime(candidateDate.getTime());
    }

    return {
      userId,
      label: `${prefix} ${r.label}`,
      description: `Auto-generated: ${r.merchant}`,
      merchant: r.merchant,
      amount: (r.amount),
      taxRate: (r.taxRate),
      type: r.type,
      currency: 'USD',
      frequency: r.frequency,
      dayOfMonth: r.dayOfMonth || null,
      nextRunDate,
      isActive: r.isActive,
    };
  });

  await prisma.recurringTransaction.createMany({
    data: recurringToCreate,
  });

  return recurringToCreate.length;
}

/**
 * Seed tax templates from predefined data
 */
async function seedTaxTemplates(userId: string): Promise<number> {
  const templatesToCreate = SEED_TAX_TEMPLATES.map((t) => ({
    userId,
    label: t.label,
    merchant: t.merchant || null,
    taxRate: (t.taxRate),
    type: t.type,
    isDefault: t.isDefault || false,
  }));

  await prisma.taxTemplate.createMany({
    data: templatesToCreate,
  });

  return templatesToCreate.length;
}

/**
 * Get summary of seeded data for a user
 */
export async function getSeedSummary(userId: string, prefix: string = DEFAULT_PREFIX) {
  const [transactions, receiptJobs, recurringTransactions, taxTemplates] = await Promise.all([
    prisma.transaction.count({
      where: { userId, description: { startsWith: prefix } },
    }),
    prisma.receiptJob.count({
      where: { userId },
    }),
    prisma.recurringTransaction.count({
      where: { userId, label: { startsWith: prefix } },
    }),
    prisma.taxTemplate.count({
      where: { userId },
    }),
  ]);

  const totals = await prisma.transaction.aggregate({
    where: { userId, description: { startsWith: prefix } },
    _sum: {
      totalAmount: true,
      taxAmount: true,
    },
  });

  return {
    counts: {
      transactions,
      receiptJobs,
      recurringTransactions,
      taxTemplates,
    },
    totals: {
      totalSpent: totals._sum.totalAmount?.toString() || '0',
      totalTax: totals._sum.taxAmount?.toString() || '0',
    },
  };
}
