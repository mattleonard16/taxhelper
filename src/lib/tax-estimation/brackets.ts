/**
 * 2024 Federal Tax Brackets
 * Source: IRS Revenue Procedure 2023-34
 * Note: These will need annual updates
 */

import type { FilingStatus } from './types';

export type TaxBracket = {
  min: number;
  max: number;
  rate: number;
  baseTax: number;
};

/**
 * 2024 Federal income tax brackets by filing status
 * Each bracket shows: income range, marginal rate, and cumulative tax up to that bracket
 */
export const FEDERAL_TAX_BRACKETS_2024: Record<FilingStatus, TaxBracket[]> = {
  SINGLE: [
    { min: 0, max: 11600, rate: 0.10, baseTax: 0 },
    { min: 11600, max: 47150, rate: 0.12, baseTax: 1160 },
    { min: 47150, max: 100525, rate: 0.22, baseTax: 5426 },
    { min: 100525, max: 191950, rate: 0.24, baseTax: 17168.50 },
    { min: 191950, max: 243725, rate: 0.32, baseTax: 39110.50 },
    { min: 243725, max: 609350, rate: 0.35, baseTax: 55678.50 },
    { min: 609350, max: Infinity, rate: 0.37, baseTax: 183647.25 },
  ],
  MARRIED_FILING_JOINTLY: [
    { min: 0, max: 23200, rate: 0.10, baseTax: 0 },
    { min: 23200, max: 94300, rate: 0.12, baseTax: 2320 },
    { min: 94300, max: 201050, rate: 0.22, baseTax: 10852 },
    { min: 201050, max: 383900, rate: 0.24, baseTax: 34337 },
    { min: 383900, max: 487450, rate: 0.32, baseTax: 78221 },
    { min: 487450, max: 731200, rate: 0.35, baseTax: 111357 },
    { min: 731200, max: Infinity, rate: 0.37, baseTax: 196669.50 },
  ],
  MARRIED_FILING_SEPARATELY: [
    { min: 0, max: 11600, rate: 0.10, baseTax: 0 },
    { min: 11600, max: 47150, rate: 0.12, baseTax: 1160 },
    { min: 47150, max: 100525, rate: 0.22, baseTax: 5426 },
    { min: 100525, max: 191950, rate: 0.24, baseTax: 17168.50 },
    { min: 191950, max: 243725, rate: 0.32, baseTax: 39110.50 },
    { min: 243725, max: 365600, rate: 0.35, baseTax: 55678.50 },
    { min: 365600, max: Infinity, rate: 0.37, baseTax: 98334.75 },
  ],
  HEAD_OF_HOUSEHOLD: [
    { min: 0, max: 16550, rate: 0.10, baseTax: 0 },
    { min: 16550, max: 63100, rate: 0.12, baseTax: 1655 },
    { min: 63100, max: 100500, rate: 0.22, baseTax: 7241 },
    { min: 100500, max: 191950, rate: 0.24, baseTax: 15469 },
    { min: 191950, max: 243700, rate: 0.32, baseTax: 37417 },
    { min: 243700, max: 609350, rate: 0.35, baseTax: 53977 },
    { min: 609350, max: Infinity, rate: 0.37, baseTax: 181954.50 },
  ],
};

/**
 * Federal tax brackets by year
 * 2025 uses same as 2024 (placeholder until IRS publishes official 2025 values)
 */
export const FEDERAL_TAX_BRACKETS_BY_YEAR: Record<number, Record<FilingStatus, TaxBracket[]>> = {
  2024: FEDERAL_TAX_BRACKETS_2024,
  2025: FEDERAL_TAX_BRACKETS_2024, // Placeholder - update when IRS publishes 2025 brackets
  2026: FEDERAL_TAX_BRACKETS_2024, // Placeholder - update when IRS publishes 2026 brackets
};

/**
 * 2024 Self-Employment Tax Rates
 */
export const SELF_EMPLOYMENT_TAX = {
  /** Combined Social Security + Medicare rate for self-employed */
  RATE: 0.153,
  /** Social Security portion */
  SOCIAL_SECURITY_RATE: 0.124,
  /** Medicare portion */
  MEDICARE_RATE: 0.029,
  /** Social Security wage base limit for 2024 */
  SOCIAL_SECURITY_WAGE_BASE: 168600,
  /** Additional Medicare tax threshold (single/HoH) */
  ADDITIONAL_MEDICARE_THRESHOLD_SINGLE: 200000,
  /** Additional Medicare tax threshold (MFJ) */
  ADDITIONAL_MEDICARE_THRESHOLD_MFJ: 250000,
  /** Additional Medicare tax threshold (MFS) */
  ADDITIONAL_MEDICARE_THRESHOLD_MFS: 125000,
  /** Additional Medicare tax rate */
  ADDITIONAL_MEDICARE_RATE: 0.009,
  /** Self-employment income multiplier (to account for deductible half of SE tax) */
  TAXABLE_INCOME_MULTIPLIER: 0.9235,
} as const;

/**
 * Standard deduction amounts for 2024
 */
export const STANDARD_DEDUCTION_2024: Record<FilingStatus, number> = {
  SINGLE: 14600,
  MARRIED_FILING_JOINTLY: 29200,
  MARRIED_FILING_SEPARATELY: 14600,
  HEAD_OF_HOUSEHOLD: 21900,
};

/**
 * Standard deduction amounts by year
 * 2025 uses same as 2024 (placeholder until IRS publishes official values)
 */
export const STANDARD_DEDUCTION_BY_YEAR: Record<number, Record<FilingStatus, number>> = {
  2024: STANDARD_DEDUCTION_2024,
  2025: STANDARD_DEDUCTION_2024, // Placeholder - update when IRS publishes 2025 values
  2026: STANDARD_DEDUCTION_2024, // Placeholder - update when IRS publishes 2026 values
};

/**
 * Gets the tax brackets for a given year, falling back to the closest available year
 */
export function getTaxBracketsForYear(
  taxYear: number,
  filingStatus: FilingStatus
): TaxBracket[] {
  const yearBrackets = FEDERAL_TAX_BRACKETS_BY_YEAR[taxYear];
  if (yearBrackets) {
    return yearBrackets[filingStatus];
  }
  // Fall back to 2024 brackets for years not yet defined
  return FEDERAL_TAX_BRACKETS_2024[filingStatus];
}

/**
 * Gets the standard deduction for a given year, falling back to the closest available year
 */
export function getStandardDeductionForYear(
  taxYear: number,
  filingStatus: FilingStatus
): number {
  const yearDeductions = STANDARD_DEDUCTION_BY_YEAR[taxYear];
  if (yearDeductions) {
    return yearDeductions[filingStatus];
  }
  // Fall back to 2024 deductions for years not yet defined
  return STANDARD_DEDUCTION_2024[filingStatus];
}

/**
 * High-income AGI threshold for safe harbor rules
 * Above this, must pay 110% of prior year tax instead of 100%
 */
export const HIGH_INCOME_AGI_THRESHOLD = 150000;

/**
 * Calculates federal income tax for a given taxable income
 * @param taxableIncome - The taxable income amount
 * @param filingStatus - The filing status
 * @param taxYear - The tax year (defaults to current year)
 */
export function calculateFederalTax(
  taxableIncome: number,
  filingStatus: FilingStatus,
  taxYear: number = new Date().getFullYear()
): number {
  if (taxableIncome <= 0) return 0;

  const brackets = getTaxBracketsForYear(taxYear, filingStatus);

  for (let i = brackets.length - 1; i >= 0; i--) {
    const bracket = brackets[i];
    if (taxableIncome > bracket.min) {
      return bracket.baseTax + (taxableIncome - bracket.min) * bracket.rate;
    }
  }

  return 0;
}

/**
 * Gets the Additional Medicare Tax threshold based on filing status
 * MFS has a lower threshold ($125k) than Single/HoH ($200k) or MFJ ($250k)
 */
function getAdditionalMedicareThreshold(filingStatus: FilingStatus): number {
  switch (filingStatus) {
    case 'MARRIED_FILING_JOINTLY':
      return SELF_EMPLOYMENT_TAX.ADDITIONAL_MEDICARE_THRESHOLD_MFJ;
    case 'MARRIED_FILING_SEPARATELY':
      return SELF_EMPLOYMENT_TAX.ADDITIONAL_MEDICARE_THRESHOLD_MFS;
    default:
      return SELF_EMPLOYMENT_TAX.ADDITIONAL_MEDICARE_THRESHOLD_SINGLE;
  }
}

/**
 * Calculates self-employment tax
 * Returns both the tax amount and the deductible portion (half of SE tax)
 */
export function calculateSelfEmploymentTax(
  netSelfEmploymentIncome: number,
  filingStatus: FilingStatus
): { seTax: number; deductiblePortion: number } {
  if (netSelfEmploymentIncome <= 0) {
    return { seTax: 0, deductiblePortion: 0 };
  }

  // Calculate taxable SE income (92.35% of net)
  const taxableSEIncome = netSelfEmploymentIncome * SELF_EMPLOYMENT_TAX.TAXABLE_INCOME_MULTIPLIER;

  // Social Security portion (capped at wage base)
  const socialSecurityIncome = Math.min(taxableSEIncome, SELF_EMPLOYMENT_TAX.SOCIAL_SECURITY_WAGE_BASE);
  const socialSecurityTax = socialSecurityIncome * SELF_EMPLOYMENT_TAX.SOCIAL_SECURITY_RATE;

  // Medicare portion (no cap)
  const medicareTax = taxableSEIncome * SELF_EMPLOYMENT_TAX.MEDICARE_RATE;

  // Additional Medicare tax for high earners
  const additionalMedicareThreshold = getAdditionalMedicareThreshold(filingStatus);

  const additionalMedicareIncome = Math.max(0, taxableSEIncome - additionalMedicareThreshold);
  const additionalMedicareTax = additionalMedicareIncome * SELF_EMPLOYMENT_TAX.ADDITIONAL_MEDICARE_RATE;

  const totalSETax = socialSecurityTax + medicareTax + additionalMedicareTax;
  const deductiblePortion = totalSETax / 2;

  return {
    seTax: Math.round(totalSETax * 100) / 100,
    deductiblePortion: Math.round(deductiblePortion * 100) / 100,
  };
}
