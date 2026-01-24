/**
 * Comprehensive transaction seed data
 * Designed to trigger all insight patterns and populate all dashboard views
 */

import type { SeedTransaction } from './types';

// San Francisco Bay Area sales tax rate
const SF_SALES_TAX = 0.08625;

// High tax rate for tax drag pattern detection (>9%)
const HIGH_TAX_RATE = 0.21;

// Hotel/lodging tax rate
const HOTEL_TAX_RATE = 0.15;

/**
 * Transaction data covering:
 * - All category codes (MEALS, TRAVEL, OFFICE, UTILITIES, SERVICES, SOFTWARE, GROCERIES, HEALTHCARE, OTHER)
 * - All transaction types (SALES_TAX, INCOME_TAX, OTHER)
 * - All priority levels (HIGH, MEDIUM, LOW)
 * - Insight patterns: quiet leak, tax drag, spike, duplicate, deduction
 * - Both deductible and non-deductible items
 */
export const SEED_TRANSACTIONS: SeedTransaction[] = [
  // =====================================================
  // QUIET LEAK PATTERN: Coffee (4+ occurrences, <$20 each)
  // =====================================================
  { daysAgo: 1, merchant: 'Starbucks', description: 'Morning coffee', preTax: 7.50, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },
  { daysAgo: 4, merchant: 'Starbucks', description: 'Coffee and pastry', preTax: 9.25, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },
  { daysAgo: 7, merchant: 'Starbucks', description: 'Afternoon latte', preTax: 6.75, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },
  { daysAgo: 11, merchant: 'Starbucks', description: 'Coffee', preTax: 5.95, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },
  { daysAgo: 14, merchant: 'Starbucks', description: 'Coffee run', preTax: 8.50, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },

  // =====================================================
  // QUIET LEAK PATTERN: Food delivery (3+ occurrences)
  // =====================================================
  { daysAgo: 2, merchant: 'DoorDash', description: 'Dinner delivery', preTax: 28.50, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },
  { daysAgo: 6, merchant: 'DoorDash', description: 'Lunch delivery', preTax: 22.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },
  { daysAgo: 10, merchant: 'DoorDash', description: 'Late night order', preTax: 35.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },

  // =====================================================
  // TAX DRAG PATTERN: High tax purchases (>9% tax rate, >$100 spent)
  // =====================================================
  { daysAgo: 5, merchant: 'BevMo', description: 'Wine for dinner party', preTax: 89.00, taxRate: HIGH_TAX_RATE, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'OTHER', isDeductible: false },
  { daysAgo: 18, merchant: 'Total Wine', description: 'Spirits and mixers', preTax: 125.00, taxRate: HIGH_TAX_RATE, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'OTHER', isDeductible: false },

  // =====================================================
  // SPIKE PATTERN: Large single purchases (>2x average)
  // =====================================================
  { daysAgo: 12, merchant: 'Apple Store', description: 'MacBook Air M3', preTax: 1099.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'HIGH', categoryCode: 'OFFICE', isDeductible: true },
  { daysAgo: 25, merchant: 'Best Buy', description: '4K Monitor for home office', preTax: 449.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'HIGH', categoryCode: 'OFFICE', isDeductible: true },

  // =====================================================
  // DUPLICATE PATTERN: Same merchant, similar amount, same day
  // =====================================================
  { daysAgo: 3, merchant: 'CVS Pharmacy', description: 'Medicine', preTax: 24.99, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'HEALTHCARE', isDeductible: true },
  { daysAgo: 3, merchant: 'CVS Pharmacy', description: 'Vitamins', preTax: 22.50, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'HEALTHCARE', isDeductible: true },

  // =====================================================
  // DEDUCTIBLE: Business travel
  // =====================================================
  { daysAgo: 8, merchant: 'Uber', description: 'Airport ride - client meeting', preTax: 52.00, taxRate: 0, type: 'OTHER', priority: 'MEDIUM', categoryCode: 'TRAVEL', isDeductible: true },
  { daysAgo: 8, merchant: 'Marriott', description: 'Business trip - 2 nights', preTax: 389.00, taxRate: HOTEL_TAX_RATE, type: 'OTHER', priority: 'HIGH', categoryCode: 'TRAVEL', isDeductible: true },
  { daysAgo: 9, merchant: 'United Airlines', description: 'Flight to NYC - conference', preTax: 425.00, taxRate: 0.075, type: 'OTHER', priority: 'HIGH', categoryCode: 'TRAVEL', isDeductible: true },
  { daysAgo: 7, merchant: 'Lyft', description: 'Client site visit', preTax: 28.00, taxRate: 0, type: 'OTHER', priority: 'LOW', categoryCode: 'TRAVEL', isDeductible: true },

  // =====================================================
  // DEDUCTIBLE: Home office expenses (worksFromHome users)
  // =====================================================
  { daysAgo: 15, merchant: 'Comcast', description: 'Internet service - home office', preTax: 89.99, taxRate: 0.08, type: 'OTHER', priority: 'MEDIUM', categoryCode: 'UTILITIES', isDeductible: true },
  { daysAgo: 20, merchant: 'PG&E', description: 'Electric bill', preTax: 156.00, taxRate: 0, type: 'OTHER', priority: 'MEDIUM', categoryCode: 'UTILITIES', isDeductible: true },
  { daysAgo: 45, merchant: 'AT&T', description: 'Business phone line', preTax: 65.00, taxRate: 0.095, type: 'OTHER', priority: 'LOW', categoryCode: 'UTILITIES', isDeductible: true },

  // =====================================================
  // DEDUCTIBLE: Office supplies
  // =====================================================
  { daysAgo: 22, merchant: 'Amazon', description: 'Office supplies - notebooks, pens', preTax: 45.99, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'OFFICE', isDeductible: true },
  { daysAgo: 30, merchant: 'Staples', description: 'Printer paper and ink', preTax: 78.50, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'OFFICE', isDeductible: true },
  { daysAgo: 35, merchant: 'IKEA', description: 'Standing desk mat', preTax: 35.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'OFFICE', isDeductible: true },

  // =====================================================
  // DEDUCTIBLE: Software & subscriptions
  // =====================================================
  { daysAgo: 1, merchant: 'GitHub', description: 'Pro subscription', preTax: 4.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'SOFTWARE', isDeductible: true },
  { daysAgo: 5, merchant: 'Adobe', description: 'Creative Cloud monthly', preTax: 54.99, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'SOFTWARE', isDeductible: true },
  { daysAgo: 10, merchant: 'Figma', description: 'Professional plan', preTax: 15.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'SOFTWARE', isDeductible: true },
  { daysAgo: 28, merchant: 'Notion', description: 'Team workspace', preTax: 10.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'SOFTWARE', isDeductible: true },

  // =====================================================
  // DEDUCTIBLE: Professional services
  // =====================================================
  { daysAgo: 40, merchant: 'TurboTax', description: 'Tax preparation software', preTax: 89.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'HIGH', categoryCode: 'SERVICES', isDeductible: true },
  { daysAgo: 60, merchant: 'LegalZoom', description: 'LLC formation', preTax: 149.00, taxRate: 0, type: 'OTHER', priority: 'HIGH', categoryCode: 'SERVICES', isDeductible: true },

  // =====================================================
  // DEDUCTIBLE: Healthcare (self-employed or HSA)
  // =====================================================
  { daysAgo: 16, merchant: 'Kaiser Permanente', description: 'Monthly premium', preTax: 485.00, taxRate: 0, type: 'OTHER', priority: 'HIGH', categoryCode: 'HEALTHCARE', isDeductible: true },
  { daysAgo: 19, merchant: 'Walgreens', description: 'Prescription medication', preTax: 35.00, taxRate: 0, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'HEALTHCARE', isDeductible: true },

  // =====================================================
  // NON-DEDUCTIBLE: Groceries
  // =====================================================
  { daysAgo: 2, merchant: 'Whole Foods', description: 'Weekly groceries', preTax: 145.00, taxRate: 0.02, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'GROCERIES', isDeductible: false },
  { daysAgo: 9, merchant: 'Trader Joe\'s', description: 'Groceries', preTax: 78.50, taxRate: 0.02, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'GROCERIES', isDeductible: false },
  { daysAgo: 16, merchant: 'Costco', description: 'Bulk groceries', preTax: 285.00, taxRate: 0.02, type: 'SALES_TAX', priority: 'HIGH', categoryCode: 'GROCERIES', isDeductible: false },
  { daysAgo: 23, merchant: 'Safeway', description: 'Groceries', preTax: 62.00, taxRate: 0.02, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'GROCERIES', isDeductible: false },

  // =====================================================
  // NON-DEDUCTIBLE: Personal entertainment
  // =====================================================
  { daysAgo: 4, merchant: 'Netflix', description: 'Streaming subscription', preTax: 22.99, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'OTHER', isDeductible: false },
  { daysAgo: 6, merchant: 'Spotify', description: 'Premium subscription', preTax: 14.99, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'OTHER', isDeductible: false },
  { daysAgo: 13, merchant: 'AMC Theatres', description: 'Movie tickets', preTax: 32.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'MEALS', isDeductible: false },

  // =====================================================
  // NON-DEDUCTIBLE: Gas & personal travel
  // =====================================================
  { daysAgo: 3, merchant: 'Chevron', description: 'Gas', preTax: 65.00, taxRate: 0.0511, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'TRAVEL', isDeductible: false },
  { daysAgo: 10, merchant: 'Shell', description: 'Gas fill-up', preTax: 58.00, taxRate: 0.0511, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'TRAVEL', isDeductible: false },
  { daysAgo: 17, merchant: 'Chevron', description: 'Gas', preTax: 72.00, taxRate: 0.0511, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'TRAVEL', isDeductible: false },

  // =====================================================
  // INCOME TAX: Estimated quarterly payments
  // =====================================================
  { daysAgo: 45, merchant: 'IRS', description: 'Q4 Estimated Tax Payment', preTax: 2500.00, taxRate: 0, type: 'INCOME_TAX', priority: 'HIGH', categoryCode: 'OTHER', isDeductible: false },
  { daysAgo: 90, merchant: 'CA Franchise Tax Board', description: 'Q3 State Tax Payment', preTax: 850.00, taxRate: 0, type: 'INCOME_TAX', priority: 'HIGH', categoryCode: 'OTHER', isDeductible: false },

  // =====================================================
  // OTHER: Miscellaneous
  // =====================================================
  { daysAgo: 21, merchant: 'Home Depot', description: 'Home repair supplies', preTax: 156.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'OTHER', isDeductible: false },
  { daysAgo: 27, merchant: 'Target', description: 'Household items', preTax: 89.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'LOW', categoryCode: 'OTHER', isDeductible: false },
  { daysAgo: 33, merchant: 'REI', description: 'Camping gear', preTax: 245.00, taxRate: SF_SALES_TAX, type: 'SALES_TAX', priority: 'MEDIUM', categoryCode: 'OTHER', isDeductible: false },
];

/**
 * Calculate total amount from pre-tax and tax rate
 */
export function calculateTotal(preTax: number, taxRate: number): number {
  return Number((preTax * (1 + taxRate)).toFixed(2));
}

/**
 * Calculate tax amount from pre-tax and tax rate
 */
export function calculateTax(preTax: number, taxRate: number): number {
  return Number((preTax * taxRate).toFixed(2));
}
