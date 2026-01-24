/**
 * Recurring transactions and tax templates seed data
 */

import type { SeedRecurringTransaction, SeedTaxTemplate } from './types';

// San Francisco Bay Area sales tax rate
const SF_SALES_TAX = 0.08625;

/**
 * Recurring transactions for subscription patterns
 * Includes both active and inactive subscriptions
 */
export const SEED_RECURRING_TRANSACTIONS: SeedRecurringTransaction[] = [
  // Active subscriptions
  {
    label: 'Netflix Premium',
    merchant: 'Netflix',
    amount: 22.99,
    taxRate: SF_SALES_TAX,
    type: 'SALES_TAX',
    frequency: 'MONTHLY',
    dayOfMonth: 15,
    isActive: true,
    categoryCode: 'OTHER',
    isDeductible: false,
  },
  {
    label: 'Spotify Family',
    merchant: 'Spotify',
    amount: 16.99,
    taxRate: SF_SALES_TAX,
    type: 'SALES_TAX',
    frequency: 'MONTHLY',
    dayOfMonth: 1,
    isActive: true,
    categoryCode: 'OTHER',
    isDeductible: false,
  },
  {
    label: 'Health Insurance',
    merchant: 'Kaiser Permanente',
    amount: 485.00,
    taxRate: 0,
    type: 'OTHER',
    frequency: 'MONTHLY',
    dayOfMonth: 5,
    isActive: true,
    categoryCode: 'HEALTHCARE',
    isDeductible: true,
  },
  {
    label: 'Internet Service',
    merchant: 'Comcast Xfinity',
    amount: 89.99,
    taxRate: 0.08,
    type: 'OTHER',
    frequency: 'MONTHLY',
    dayOfMonth: 20,
    isActive: true,
    categoryCode: 'UTILITIES',
    isDeductible: true,
  },
  {
    label: 'Adobe Creative Cloud',
    merchant: 'Adobe',
    amount: 54.99,
    taxRate: SF_SALES_TAX,
    type: 'SALES_TAX',
    frequency: 'MONTHLY',
    dayOfMonth: 12,
    isActive: true,
    categoryCode: 'SOFTWARE',
    isDeductible: true,
  },
  {
    label: 'GitHub Pro',
    merchant: 'GitHub',
    amount: 4.00,
    taxRate: SF_SALES_TAX,
    type: 'SALES_TAX',
    frequency: 'MONTHLY',
    dayOfMonth: 8,
    isActive: true,
    categoryCode: 'SOFTWARE',
    isDeductible: true,
  },
  // Biweekly example
  {
    label: 'House Cleaning',
    merchant: 'Handy',
    amount: 120.00,
    taxRate: 0,
    type: 'OTHER',
    frequency: 'BIWEEKLY',
    dayOfWeek: 5, // Friday
    isActive: true,
    categoryCode: 'SERVICES',
    isDeductible: false,
  },
  // Inactive subscription (paused)
  {
    label: 'Gym Membership',
    merchant: '24 Hour Fitness',
    amount: 49.99,
    taxRate: 0,
    type: 'OTHER',
    frequency: 'MONTHLY',
    dayOfMonth: 1,
    isActive: false,
    categoryCode: 'HEALTHCARE',
    isDeductible: false,
  },
  {
    label: 'Car Insurance',
    merchant: 'State Farm',
    amount: 185.00,
    taxRate: 0.035,
    type: 'OTHER',
    frequency: 'MONTHLY',
    dayOfMonth: 28,
    isActive: true,
    categoryCode: 'OTHER',
    isDeductible: false,
  },
];

/**
 * Tax templates for common merchants and scenarios
 */
export const SEED_TAX_TEMPLATES: SeedTaxTemplate[] = [
  {
    label: 'San Francisco Retail',
    taxRate: SF_SALES_TAX,
    type: 'SALES_TAX',
    isDefault: true,
  },
  {
    label: 'California Gas (incl. excise)',
    merchant: 'Gas Station',
    taxRate: 0.0511,
    type: 'SALES_TAX',
  },
  {
    label: 'Alcohol & Spirits',
    merchant: 'Liquor Store',
    taxRate: 0.21,
    type: 'SALES_TAX',
  },
  {
    label: 'Rideshare (no tax)',
    merchant: 'Uber',
    taxRate: 0,
    type: 'OTHER',
  },
  {
    label: 'Insurance Premium',
    merchant: 'Insurance',
    taxRate: 0.035,
    type: 'OTHER',
  },
  {
    label: 'Hotel/Lodging',
    merchant: 'Hotel',
    taxRate: 0.15,
    type: 'OTHER',
  },
  {
    label: 'Groceries (reduced rate)',
    merchant: 'Grocery Store',
    taxRate: 0.02,
    type: 'SALES_TAX',
  },
];

/**
 * Get active recurring transactions only
 */
export function getActiveRecurringTransactions(): SeedRecurringTransaction[] {
  return SEED_RECURRING_TRANSACTIONS.filter(t => t.isActive);
}

/**
 * Calculate monthly cost of all active recurring transactions
 */
export function calculateMonthlyRecurringCost(): number {
  return SEED_RECURRING_TRANSACTIONS
    .filter(t => t.isActive)
    .reduce((total, t) => {
      const multiplier = t.frequency === 'WEEKLY' ? 4 : t.frequency === 'BIWEEKLY' ? 2 : 1;
      return total + (t.amount * (1 + t.taxRate) * multiplier);
    }, 0);
}
