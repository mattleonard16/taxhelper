/**
 * Safe Harbor Rules for Quarterly Estimated Tax Payments
 *
 * IRS safe harbor provisions help taxpayers avoid underpayment penalties.
 * If you pay at least one of these amounts, you won't owe penalties:
 *
 * 1. 100% of prior year tax (if AGI ≤ $150k, or ≤ $75k if MFS)
 * 2. 110% of prior year tax (if AGI > $150k, or > $75k if MFS)
 * 3. 90% of current year tax
 *
 * The system recommends the LOWER of options 1/2 and option 3.
 */

import { HIGH_INCOME_AGI_THRESHOLD } from './brackets';
import type { FilingStatus, SafeHarborMethod, SafeHarborResult, TaxProfile } from './types';

/**
 * AGI threshold for high-income safe harbor (110% rule)
 * Married Filing Separately has a lower threshold ($75k instead of $150k)
 */
function getHighIncomeThreshold(filingStatus: FilingStatus): number {
  return filingStatus === 'MARRIED_FILING_SEPARATELY'
    ? HIGH_INCOME_AGI_THRESHOLD / 2
    : HIGH_INCOME_AGI_THRESHOLD;
}

/**
 * Calculates the safe harbor amount based on prior year tax
 * Returns null if prior year data is not available
 */
export function calculatePriorYearSafeHarbor(
  profile: TaxProfile
): { method: 'PRIOR_YEAR_100' | 'PRIOR_YEAR_110'; amount: number } | null {
  if (profile.priorYearTax === null) {
    return null;
  }

  const priorYearTax = profile.priorYearTax;
  const priorYearAGI = profile.priorYearAGI;
  const threshold = getHighIncomeThreshold(profile.filingStatus);

  // If we have AGI and it exceeds threshold, use 110%
  // If we don't have AGI, conservatively assume high income (110%)
  const isHighIncome = priorYearAGI === null || priorYearAGI > threshold;

  if (isHighIncome) {
    return {
      method: 'PRIOR_YEAR_110',
      amount: roundToTwoDecimals(priorYearTax * 1.10),
    };
  }

  return {
    method: 'PRIOR_YEAR_100',
    amount: roundToTwoDecimals(priorYearTax),
  };
}

/**
 * Calculates the safe harbor amount based on current year estimated tax
 */
export function calculateCurrentYearSafeHarbor(
  estimatedCurrentYearTax: number
): { method: 'CURRENT_YEAR_90'; amount: number } {
  return {
    method: 'CURRENT_YEAR_90',
    amount: roundToTwoDecimals(estimatedCurrentYearTax * 0.90),
  };
}

/**
 * Calculates the optimal safe harbor payment amount
 * Returns the lower of prior year method and current year method
 * This minimizes the required payment while still meeting safe harbor
 */
export function calculateSafeHarbor(
  profile: TaxProfile,
  estimatedCurrentYearTax: number
): SafeHarborResult {
  const priorYearMethod = calculatePriorYearSafeHarbor(profile);
  const currentYearMethod = calculateCurrentYearSafeHarbor(estimatedCurrentYearTax);

  // If no prior year data, use current year method
  if (priorYearMethod === null) {
    return {
      amount: currentYearMethod.amount,
      method: currentYearMethod.method,
      priorYearMethod: null,
      currentYearMethod,
    };
  }

  // Use the lower of the two methods
  if (priorYearMethod.amount <= currentYearMethod.amount) {
    return {
      amount: priorYearMethod.amount,
      method: priorYearMethod.method,
      priorYearMethod,
      currentYearMethod,
    };
  }

  return {
    amount: currentYearMethod.amount,
    method: currentYearMethod.method,
    priorYearMethod,
    currentYearMethod,
  };
}

/**
 * Calculates the quarterly safe harbor payment (annual amount / 4)
 */
export function getQuarterlySafeHarborAmount(annualSafeHarbor: number): number {
  return roundToTwoDecimals(annualSafeHarbor / 4);
}

/**
 * Determines if payments made so far meet safe harbor requirements
 */
export function meetsSafeHarbor(
  totalPaidYTD: number,
  quartersCompleted: number,
  safeHarborResult: SafeHarborResult
): {
  meets: boolean;
  required: number;
  shortfall: number;
} {
  const requiredYTD = getQuarterlySafeHarborAmount(safeHarborResult.amount) * quartersCompleted;
  const shortfall = Math.max(0, requiredYTD - totalPaidYTD);

  return {
    meets: shortfall === 0,
    required: requiredYTD,
    shortfall,
  };
}

/**
 * Gets a human-readable description of the safe harbor method
 */
export function getSafeHarborDescription(method: SafeHarborMethod): string {
  switch (method) {
    case 'PRIOR_YEAR_100':
      return '100% of prior year tax liability';
    case 'PRIOR_YEAR_110':
      return '110% of prior year tax liability (high income)';
    case 'CURRENT_YEAR_90':
      return '90% of current year estimated tax';
  }
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}
