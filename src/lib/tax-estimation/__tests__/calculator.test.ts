import { describe, it, expect } from "vitest";
import {
  calculateTaxBreakdown,
  calculateEffectiveTaxRate,
  createDefaultTaxProfile,
  createEmptyTaxPeriodTotals,
} from "../calculator";
import { calculateFederalTax, calculateSelfEmploymentTax } from "../brackets";
import type { TaxProfile } from "../types";

describe("calculateFederalTax", () => {
  it("calculates tax for single filer in 10% bracket", () => {
    const tax = calculateFederalTax(10000, "SINGLE");
    expect(tax).toBe(1000); // 10% of 10000
  });

  it("calculates tax for single filer in 12% bracket", () => {
    const tax = calculateFederalTax(30000, "SINGLE");
    // First 11600 at 10% = 1160
    // Remaining 18400 at 12% = 2208
    expect(tax).toBeCloseTo(3368, 0);
  });

  it("calculates tax for single filer in 22% bracket", () => {
    const tax = calculateFederalTax(60000, "SINGLE");
    // Base tax at 47150 = 5426
    // Remaining 12850 at 22% = 2827
    expect(tax).toBeCloseTo(8253, 0);
  });

  it("calculates tax for married filing jointly in 12% bracket", () => {
    const tax = calculateFederalTax(50000, "MARRIED_FILING_JOINTLY");
    // First 23200 at 10% = 2320
    // Remaining 26800 at 12% = 3216
    expect(tax).toBeCloseTo(5536, 0);
  });

  it("returns 0 for zero income", () => {
    const tax = calculateFederalTax(0, "SINGLE");
    expect(tax).toBe(0);
  });

  it("returns 0 for negative income", () => {
    const tax = calculateFederalTax(-1000, "SINGLE");
    expect(tax).toBe(0);
  });
});

describe("calculateSelfEmploymentTax", () => {
  it("calculates SE tax for moderate income", () => {
    const result = calculateSelfEmploymentTax(50000, "SINGLE");
    // 50000 * 0.9235 = 46175 taxable
    // 46175 * 0.153 = 7064.78
    expect(result.seTax).toBeCloseTo(7064.78, 0);
    expect(result.deductiblePortion).toBeCloseTo(3532.39, 0);
  });

  it("caps Social Security at wage base", () => {
    const result = calculateSelfEmploymentTax(200000, "SINGLE");
    // SE income exceeds SS wage base (168600)
    // SS portion capped, Medicare continues
    expect(result.seTax).toBeGreaterThan(0);
    expect(result.deductiblePortion).toBe(result.seTax / 2);
  });

  it("returns 0 for zero income", () => {
    const result = calculateSelfEmploymentTax(0, "SINGLE");
    expect(result.seTax).toBe(0);
    expect(result.deductiblePortion).toBe(0);
  });

  it("returns 0 for negative income", () => {
    const result = calculateSelfEmploymentTax(-5000, "SINGLE");
    expect(result.seTax).toBe(0);
    expect(result.deductiblePortion).toBe(0);
  });
});

describe("calculateTaxBreakdown", () => {
  const defaultProfile: TaxProfile = {
    filingStatus: "SINGLE",
    stateTaxRate: null,
    stateCode: null,
    isSelfEmployed: false,
    priorYearTax: null,
    priorYearAGI: null,
  };

  it("calculates tax for W-2 employee with no SE tax", () => {
    const breakdown = calculateTaxBreakdown(75000, 5000, defaultProfile);

    expect(breakdown.grossIncome).toBe(75000);
    expect(breakdown.selfEmploymentIncome).toBe(0);
    expect(breakdown.selfEmploymentTax).toBe(0);
    expect(breakdown.seDeduction).toBe(0);
    // Standard deduction = 14600, so taxable = 75000 - 14600 = 60400
    expect(breakdown.taxableIncome).toBe(60400);
    expect(breakdown.federalTax).toBeGreaterThan(0);
  });

  it("calculates tax for self-employed with SE tax", () => {
    const selfEmployedProfile: TaxProfile = {
      ...defaultProfile,
      isSelfEmployed: true,
    };

    const breakdown = calculateTaxBreakdown(100000, 10000, selfEmployedProfile);

    expect(breakdown.grossIncome).toBe(100000);
    expect(breakdown.selfEmploymentIncome).toBe(100000);
    expect(breakdown.selfEmploymentTax).toBeGreaterThan(0);
    expect(breakdown.seDeduction).toBeGreaterThan(0);
    // SE deduction reduces taxable income
    expect(breakdown.taxableIncome).toBeLessThan(100000 - breakdown.standardDeduction);
  });

  it("includes state tax when rate is provided", () => {
    const withStateTax: TaxProfile = {
      ...defaultProfile,
      stateTaxRate: 0.05,
      stateCode: "CA",
    };

    const breakdown = calculateTaxBreakdown(80000, 0, withStateTax);

    expect(breakdown.stateTax).toBeGreaterThan(0);
    expect(breakdown.totalTax).toBe(
      breakdown.federalTax + breakdown.selfEmploymentTax + breakdown.stateTax
    );
  });

  it("uses larger of standard deduction or itemized", () => {
    const breakdown1 = calculateTaxBreakdown(80000, 5000, defaultProfile);
    const breakdown2 = calculateTaxBreakdown(80000, 20000, defaultProfile);

    // With 5000 deductions, standard (14600) is used
    expect(breakdown1.taxableIncome).toBe(80000 - 14600);

    // With 20000 deductions, itemized is used
    expect(breakdown2.taxableIncome).toBe(80000 - 20000);
  });
});

describe("calculateEffectiveTaxRate", () => {
  it("calculates effective rate correctly", () => {
    const breakdown = calculateTaxBreakdown(100000, 0, createDefaultTaxProfile());
    const rate = calculateEffectiveTaxRate(breakdown);

    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThan(1);
    expect(rate).toBeCloseTo(breakdown.totalTax / 100000, 2);
  });

  it("returns 0 for zero income", () => {
    const breakdown = calculateTaxBreakdown(0, 0, createDefaultTaxProfile());
    const rate = calculateEffectiveTaxRate(breakdown);
    expect(rate).toBe(0);
  });
});

describe("createDefaultTaxProfile", () => {
  it("creates profile with default values", () => {
    const profile = createDefaultTaxProfile();

    expect(profile.filingStatus).toBe("SINGLE");
    expect(profile.stateTaxRate).toBeNull();
    expect(profile.stateCode).toBeNull();
    expect(profile.isSelfEmployed).toBe(false);
    expect(profile.priorYearTax).toBeNull();
    expect(profile.priorYearAGI).toBeNull();
  });
});

describe("createEmptyTaxPeriodTotals", () => {
  it("creates empty totals for specified year", () => {
    const totals = createEmptyTaxPeriodTotals(2024);

    expect(totals.totalIncome).toBe(0);
    expect(totals.totalDeductions).toBe(0);
    expect(totals.taxPaid).toBe(0);
    expect(totals.periodStart.getFullYear()).toBe(2024);
    expect(totals.periodStart.getMonth()).toBe(0); // January
    expect(totals.periodStart.getDate()).toBe(1);
  });
});
