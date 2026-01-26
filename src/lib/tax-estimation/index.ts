/**
 * Tax Estimation Module
 *
 * Provides quarterly estimated tax calculations for self-employed individuals
 * and freelancers. Supports:
 * - Federal income tax brackets (2024)
 * - Self-employment tax (Social Security + Medicare)
 * - State tax (flat rate)
 * - Safe harbor calculations to avoid underpayment penalties
 * - Quarterly payment deadlines
 *
 * Limitations:
 * - US tax law only
 * - 2024 brackets (needs annual updates)
 * - Simple flat state tax (not state-specific brackets)
 * - Individual filing only (no business entities)
 */

// Types
export type {
  AnnualTaxSummary,
  FilingStatus,
  QuarterlyEstimate,
  QuarterPaymentStatus,
  SafeHarborMethod,
  SafeHarborResult,
  TaxBreakdown,
  TaxPeriodTotals,
  TaxProfile,
} from './types';

// Calculator functions
export {
  calculateEffectiveTaxRate,
  calculateQuarterlyEstimates,
  calculateTaxBreakdown,
  createDefaultTaxProfile,
  createEmptyTaxPeriodTotals,
  estimateAnnualTax,
  formatCurrency,
  generateAnnualTaxSummary,
  getRecommendedQuarterlyPayment,
} from './calculator';

// Tax brackets and calculations
export {
  calculateFederalTax,
  calculateSelfEmploymentTax,
  FEDERAL_TAX_BRACKETS_2024,
  SELF_EMPLOYMENT_TAX,
  STANDARD_DEDUCTION_2024,
} from './brackets';

// Quarterly deadlines
export {
  daysUntilQuarterDue,
  getAllQuarterDueDates,
  getCurrentQuarter,
  getQuarterDueDate,
  getQuarterForDate,
  getQuarterPeriod,
  getUpcomingDeadlines,
  isQuarterOverdue,
  QUARTERLY_DEADLINES,
} from './deadlines';

// Safe harbor calculations
export {
  calculateCurrentYearSafeHarbor,
  calculatePriorYearSafeHarbor,
  calculateSafeHarbor,
  getQuarterlySafeHarborAmount,
  getSafeHarborDescription,
  meetsSafeHarbor,
} from './safe-harbor';
