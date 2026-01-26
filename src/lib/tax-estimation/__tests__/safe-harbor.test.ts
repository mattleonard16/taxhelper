import { describe, it, expect } from "vitest";
import {
  calculatePriorYearSafeHarbor,
  calculateCurrentYearSafeHarbor,
  calculateSafeHarbor,
  getQuarterlySafeHarborAmount,
  meetsSafeHarbor,
  getSafeHarborDescription,
} from "../safe-harbor";
import type { TaxProfile } from "../types";

describe("calculatePriorYearSafeHarbor", () => {
  it("returns 100% for AGI under 150k", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 10000,
      priorYearAGI: 100000,
    };

    const result = calculatePriorYearSafeHarbor(profile);

    expect(result).not.toBeNull();
    expect(result!.method).toBe("PRIOR_YEAR_100");
    expect(result!.amount).toBe(10000);
  });

  it("returns 110% for AGI over 150k", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 20000,
      priorYearAGI: 200000,
    };

    const result = calculatePriorYearSafeHarbor(profile);

    expect(result).not.toBeNull();
    expect(result!.method).toBe("PRIOR_YEAR_110");
    expect(result!.amount).toBe(22000); // 20000 * 1.10
  });

  it("returns 110% for MFS with AGI over 75k", () => {
    const profile: TaxProfile = {
      filingStatus: "MARRIED_FILING_SEPARATELY",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 15000,
      priorYearAGI: 100000,
    };

    const result = calculatePriorYearSafeHarbor(profile);

    expect(result).not.toBeNull();
    expect(result!.method).toBe("PRIOR_YEAR_110");
    expect(result!.amount).toBe(16500); // 15000 * 1.10
  });

  it("returns null when prior year tax is not available", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: null,
      priorYearAGI: null,
    };

    const result = calculatePriorYearSafeHarbor(profile);
    expect(result).toBeNull();
  });

  it("assumes high income (110%) when AGI is not available", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 10000,
      priorYearAGI: null,
    };

    const result = calculatePriorYearSafeHarbor(profile);

    expect(result).not.toBeNull();
    expect(result!.method).toBe("PRIOR_YEAR_110");
    expect(result!.amount).toBe(11000);
  });
});

describe("calculateCurrentYearSafeHarbor", () => {
  it("returns 90% of estimated tax", () => {
    const result = calculateCurrentYearSafeHarbor(50000);

    expect(result.method).toBe("CURRENT_YEAR_90");
    expect(result.amount).toBe(45000);
  });

  it("handles zero tax", () => {
    const result = calculateCurrentYearSafeHarbor(0);

    expect(result.method).toBe("CURRENT_YEAR_90");
    expect(result.amount).toBe(0);
  });
});

describe("calculateSafeHarbor", () => {
  it("uses prior year method when it's lower", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 10000,
      priorYearAGI: 100000,
    };

    // 100% prior year = 10000
    // 90% current year = 18000
    const result = calculateSafeHarbor(profile, 20000);

    expect(result.method).toBe("PRIOR_YEAR_100");
    expect(result.amount).toBe(10000);
  });

  it("uses current year method when it's lower", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 30000,
      priorYearAGI: 100000,
    };

    // 100% prior year = 30000
    // 90% current year = 18000
    const result = calculateSafeHarbor(profile, 20000);

    expect(result.method).toBe("CURRENT_YEAR_90");
    expect(result.amount).toBe(18000);
  });

  it("falls back to current year when no prior year data", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: null,
      priorYearAGI: null,
    };

    const result = calculateSafeHarbor(profile, 20000);

    expect(result.method).toBe("CURRENT_YEAR_90");
    expect(result.amount).toBe(18000);
    expect(result.priorYearMethod).toBeNull();
  });

  it("includes both methods in result", () => {
    const profile: TaxProfile = {
      filingStatus: "SINGLE",
      stateTaxRate: null,
      stateCode: null,
      isSelfEmployed: false,
      priorYearTax: 15000,
      priorYearAGI: 100000,
    };

    const result = calculateSafeHarbor(profile, 20000);

    expect(result.priorYearMethod).not.toBeNull();
    expect(result.priorYearMethod!.amount).toBe(15000);
    expect(result.currentYearMethod.amount).toBe(18000);
  });
});

describe("getQuarterlySafeHarborAmount", () => {
  it("divides annual amount by 4", () => {
    expect(getQuarterlySafeHarborAmount(40000)).toBe(10000);
    expect(getQuarterlySafeHarborAmount(10000)).toBe(2500);
  });

  it("rounds to two decimal places", () => {
    expect(getQuarterlySafeHarborAmount(10001)).toBe(2500.25);
  });
});

describe("meetsSafeHarbor", () => {
  const safeHarborResult = {
    amount: 40000,
    method: "PRIOR_YEAR_100" as const,
    priorYearMethod: { method: "PRIOR_YEAR_100" as const, amount: 40000 },
    currentYearMethod: { method: "CURRENT_YEAR_90" as const, amount: 45000 },
  };

  it("returns true when payments meet safe harbor", () => {
    // After 2 quarters, should have paid 20000 (40000 / 4 * 2)
    const result = meetsSafeHarbor(20000, 2, safeHarborResult);

    expect(result.meets).toBe(true);
    expect(result.required).toBe(20000);
    expect(result.shortfall).toBe(0);
  });

  it("returns false when payments are short", () => {
    const result = meetsSafeHarbor(15000, 2, safeHarborResult);

    expect(result.meets).toBe(false);
    expect(result.required).toBe(20000);
    expect(result.shortfall).toBe(5000);
  });

  it("handles overpayment gracefully", () => {
    const result = meetsSafeHarbor(30000, 2, safeHarborResult);

    expect(result.meets).toBe(true);
    expect(result.shortfall).toBe(0);
  });
});

describe("getSafeHarborDescription", () => {
  it("returns correct description for PRIOR_YEAR_100", () => {
    expect(getSafeHarborDescription("PRIOR_YEAR_100")).toBe(
      "100% of prior year tax liability"
    );
  });

  it("returns correct description for PRIOR_YEAR_110", () => {
    expect(getSafeHarborDescription("PRIOR_YEAR_110")).toBe(
      "110% of prior year tax liability (high income)"
    );
  });

  it("returns correct description for CURRENT_YEAR_90", () => {
    expect(getSafeHarborDescription("CURRENT_YEAR_90")).toBe(
      "90% of current year estimated tax"
    );
  });
});
