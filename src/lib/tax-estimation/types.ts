/**
 * Types for tax estimation module
 */

export type FilingStatus =
  | 'SINGLE'
  | 'MARRIED_FILING_JOINTLY'
  | 'MARRIED_FILING_SEPARATELY'
  | 'HEAD_OF_HOUSEHOLD';

export type SafeHarborMethod =
  | 'PRIOR_YEAR_100'
  | 'PRIOR_YEAR_110'
  | 'CURRENT_YEAR_90';

/**
 * User's tax profile for calculations
 */
export type TaxProfile = {
  filingStatus: FilingStatus;
  stateTaxRate: number | null;
  stateCode: string | null;
  isSelfEmployed: boolean;
  priorYearTax: number | null;
  priorYearAGI: number | null;
};

/**
 * Income and expense totals for a period
 */
export type TaxPeriodTotals = {
  /** Total income (INCOME transaction type) */
  totalIncome: number;
  /** Total deductible expenses */
  totalDeductions: number;
  /** Total tax already paid (SALES_TAX, INCOME_TAX) */
  taxPaid: number;
  /** Start of the period */
  periodStart: Date;
  /** End of the period */
  periodEnd: Date;
};

/**
 * Quarterly estimate result
 */
export type QuarterlyEstimate = {
  quarter: 1 | 2 | 3 | 4;
  taxYear: number;
  dueDate: Date;
  /** Estimated tax liability for this quarter */
  estimatedTax: number;
  /** Amount needed to meet safe harbor */
  safeHarborAmount: number;
  /** Which safe harbor method produces the lower payment */
  recommendedMethod: SafeHarborMethod;
  /** Breakdown of how the estimate was calculated */
  breakdown: TaxBreakdown;
};

/**
 * Detailed tax calculation breakdown
 */
export type TaxBreakdown = {
  /** Gross income */
  grossIncome: number;
  /** Self-employment income (subset of gross) */
  selfEmploymentIncome: number;
  /** Total deductions */
  deductions: number;
  /** Half of SE tax (deductible) */
  seDeduction: number;
  /** Standard deduction amount */
  standardDeduction: number;
  /** Taxable income after deductions */
  taxableIncome: number;
  /** Federal income tax */
  federalTax: number;
  /** Self-employment tax */
  selfEmploymentTax: number;
  /** State tax (if applicable) */
  stateTax: number;
  /** Total estimated tax */
  totalTax: number;
};

/**
 * Safe harbor calculation result
 */
export type SafeHarborResult = {
  /** Amount required for safe harbor */
  amount: number;
  /** Method used (lower of two options) */
  method: SafeHarborMethod;
  /** Prior year 100/110% calculation */
  priorYearMethod: {
    method: 'PRIOR_YEAR_100' | 'PRIOR_YEAR_110';
    amount: number;
  } | null;
  /** Current year 90% calculation */
  currentYearMethod: {
    method: 'CURRENT_YEAR_90';
    amount: number;
  };
};

/**
 * Payment status for a quarter
 */
export type QuarterPaymentStatus = {
  quarter: 1 | 2 | 3 | 4;
  taxYear: number;
  dueDate: Date;
  estimatedAmount: number;
  paidAmount: number | null;
  isPaid: boolean;
  isOverdue: boolean;
  daysUntilDue: number;
  safeHarborAmount: number | null;
  safeHarborMethod: SafeHarborMethod | null;
};

/**
 * Annual tax estimate summary
 */
export type AnnualTaxSummary = {
  taxYear: number;
  estimatedAnnualTax: number;
  quarterlyEstimates: QuarterlyEstimate[];
  totalPaid: number;
  remainingLiability: number;
  breakdown: TaxBreakdown;
  safeHarbor: SafeHarborResult;
};
