/**
 * Tax Estimation Calculator
 * Calculates federal, state, and self-employment tax estimates
 */

import {
  calculateFederalTax,
  calculateSelfEmploymentTax,
  getStandardDeductionForYear,
} from './brackets';
import { getAllQuarterDueDates, getQuarterPeriod } from './deadlines';
import { calculateSafeHarbor, getQuarterlySafeHarborAmount } from './safe-harbor';
import type {
  AnnualTaxSummary,
  FilingStatus,
  QuarterlyEstimate,
  TaxBreakdown,
  TaxPeriodTotals,
  TaxProfile,
} from './types';

/**
 * Calculates complete tax breakdown for a given income and profile
 * @param grossIncome - Total gross income
 * @param deductions - Itemized deductions
 * @param profile - Tax profile with filing status and other settings
 * @param taxYear - Tax year for bracket lookup (defaults to current year)
 */
export function calculateTaxBreakdown(
  grossIncome: number,
  deductions: number,
  profile: TaxProfile,
  taxYear: number = new Date().getFullYear()
): TaxBreakdown {
  const { filingStatus, stateTaxRate, isSelfEmployed } = profile;

  // For self-employed, all income is considered self-employment income
  const selfEmploymentIncome = isSelfEmployed ? grossIncome : 0;

  // Calculate self-employment tax first (needed for SE deduction)
  const seResult = calculateSelfEmploymentTax(selfEmploymentIncome, filingStatus);
  const selfEmploymentTax = seResult.seTax;
  const seDeduction = seResult.deductiblePortion;

  // Standard deduction for the filing status and tax year
  const standardDeduction = getStandardDeductionForYear(taxYear, filingStatus);

  // Calculate taxable income
  // Taxable = Gross - (SE deduction) - max(Standard deduction, Itemized deductions)
  const totalDeductions = Math.max(standardDeduction, deductions);
  const taxableIncome = Math.max(0, grossIncome - seDeduction - totalDeductions);

  // Federal income tax using the correct year's brackets
  const federalTax = calculateFederalTax(taxableIncome, filingStatus, taxYear);

  // State tax (simple flat rate if provided)
  const stateTax = stateTaxRate ? taxableIncome * stateTaxRate : 0;

  // Total estimated tax
  const totalTax = federalTax + selfEmploymentTax + stateTax;

  return {
    grossIncome,
    selfEmploymentIncome,
    deductions,
    seDeduction,
    standardDeduction,
    taxableIncome,
    federalTax: roundCurrency(federalTax),
    selfEmploymentTax: roundCurrency(selfEmploymentTax),
    stateTax: roundCurrency(stateTax),
    totalTax: roundCurrency(totalTax),
  };
}

/**
 * Estimates annual tax based on year-to-date totals
 * Annualizes current income/expenses to project full-year liability
 * Uses the tax year from ytdTotals.periodStart to ensure correct brackets
 */
export function estimateAnnualTax(
  ytdTotals: TaxPeriodTotals,
  profile: TaxProfile
): TaxBreakdown {
  // Derive tax year from the period start date
  const taxYear = ytdTotals.periodStart.getFullYear();
  const today = new Date();
  const yearStart = new Date(taxYear, 0, 1);

  // Calculate what fraction of the year has passed
  const daysPassed = Math.max(1, Math.floor((today.getTime() - yearStart.getTime()) / (1000 * 60 * 60 * 24)));
  const daysInYear = 365; // Simplified, not accounting for leap years

  // Annualize the YTD figures
  const annualizationFactor = daysInYear / daysPassed;
  const annualizedIncome = ytdTotals.totalIncome * annualizationFactor;
  const annualizedDeductions = ytdTotals.totalDeductions * annualizationFactor;

  return calculateTaxBreakdown(annualizedIncome, annualizedDeductions, profile, taxYear);
}

/**
 * Calculates quarterly estimated tax payments for a tax year
 */
export function calculateQuarterlyEstimates(
  ytdTotals: TaxPeriodTotals,
  profile: TaxProfile,
  taxYear: number
): QuarterlyEstimate[] {
  const annualBreakdown = estimateAnnualTax(ytdTotals, profile);
  const safeHarbor = calculateSafeHarbor(profile, annualBreakdown.totalTax);
  const quarterlyDueDates = getAllQuarterDueDates(taxYear);

  // Each quarter pays 1/4 of the estimated annual tax
  const quarterlyEstimatedTax = roundCurrency(annualBreakdown.totalTax / 4);
  const quarterlySafeHarbor = getQuarterlySafeHarborAmount(safeHarbor.amount);

  return quarterlyDueDates.map(({ quarter, dueDate }) => ({
    quarter,
    taxYear,
    dueDate,
    estimatedTax: quarterlyEstimatedTax,
    safeHarborAmount: quarterlySafeHarbor,
    recommendedMethod: safeHarbor.method,
    breakdown: annualBreakdown,
  }));
}

/**
 * Generates a complete annual tax summary
 */
export function generateAnnualTaxSummary(
  ytdTotals: TaxPeriodTotals,
  profile: TaxProfile,
  taxYear: number,
  totalPaidYTD: number = 0
): AnnualTaxSummary {
  const breakdown = estimateAnnualTax(ytdTotals, profile);
  const safeHarbor = calculateSafeHarbor(profile, breakdown.totalTax);
  const quarterlyEstimates = calculateQuarterlyEstimates(ytdTotals, profile, taxYear);

  return {
    taxYear,
    estimatedAnnualTax: breakdown.totalTax,
    quarterlyEstimates,
    totalPaid: totalPaidYTD,
    remainingLiability: Math.max(0, breakdown.totalTax - totalPaidYTD),
    breakdown,
    safeHarbor,
  };
}

/**
 * Calculates the recommended quarterly payment amount
 * Takes the higher of estimated tax and safe harbor to avoid penalties
 */
export function getRecommendedQuarterlyPayment(
  estimate: QuarterlyEstimate
): number {
  return Math.max(estimate.estimatedTax, estimate.safeHarborAmount);
}

/**
 * Creates default tax period totals for when no data is available
 */
export function createEmptyTaxPeriodTotals(taxYear: number): TaxPeriodTotals {
  return {
    totalIncome: 0,
    totalDeductions: 0,
    taxPaid: 0,
    periodStart: new Date(taxYear, 0, 1),
    periodEnd: new Date(),
  };
}

/**
 * Creates a default tax profile with conservative defaults
 */
export function createDefaultTaxProfile(): TaxProfile {
  return {
    filingStatus: 'SINGLE',
    stateTaxRate: null,
    stateCode: null,
    isSelfEmployed: false,
    priorYearTax: null,
    priorYearAGI: null,
  };
}

/**
 * Calculates effective tax rate
 */
export function calculateEffectiveTaxRate(breakdown: TaxBreakdown): number {
  if (breakdown.grossIncome <= 0) return 0;
  return roundCurrency(breakdown.totalTax / breakdown.grossIncome);
}

/**
 * Formats currency for display
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
