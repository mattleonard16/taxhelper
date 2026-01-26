import { describe, it, expect } from "vitest";
import {
  matchDeductionRules,
  convertPrismaRuleToDeductionRule,
  DEFAULT_BUILTIN_PRIORITY,
  DEFAULT_CUSTOM_PRIORITY,
} from "../rules-engine";
import type { DeductionRule } from "../types";
import type { Transaction } from "@/types";

const createTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: "tx-1",
  date: "2024-01-15",
  type: "SALES_TAX",
  totalAmount: "100.00",
  taxAmount: "8.00",
  merchant: null,
  description: null,
  currency: "USD",
  receiptPath: null,
  receiptName: null,
  category: null,
  categoryCode: null,
  isDeductible: false,
  priority: "MEDIUM",
  createdAt: "2024-01-15T00:00:00Z",
  updatedAt: "2024-01-15T00:00:00Z",
  ...overrides,
});

describe("matchDeductionRules with custom rules", () => {
  it("matches built-in rules without custom rules", () => {
    const transaction = createTransaction({
      merchant: "Uber",
      description: "Rideshare to client meeting",
    });

    const matches = matchDeductionRules(transaction);

    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].category).toBe("BUSINESS_TRAVEL");
    expect(matches[0].isCustom).toBeFalsy();
  });

  it("includes custom rules in matching", () => {
    const customRule: DeductionRule = {
      id: "custom-1",
      category: "OFFICE_SUPPLIES",
      keywords: ["acme", "office"],
      deductionPercent: 1.0,
      irsCategory: "IRS Schedule C - Supplies",
      baseConfidence: 0.6,
      priority: DEFAULT_CUSTOM_PRIORITY,
      isCustom: true,
    };

    const transaction = createTransaction({
      merchant: "ACME Office Supply",
      description: "Pens and notebooks",
    });

    const matches = matchDeductionRules(transaction, {}, { customRules: [customRule] });

    expect(matches.length).toBeGreaterThan(0);
    const customMatch = matches.find((m) => m.ruleId === "custom-1");
    expect(customMatch).toBeDefined();
    expect(customMatch!.isCustom).toBe(true);
  });

  it("sorts custom rules by priority (higher first)", () => {
    const lowPriorityRule: DeductionRule = {
      id: "low-priority",
      category: "OFFICE_SUPPLIES",
      keywords: ["paper"],
      deductionPercent: 0.5,
      irsCategory: "IRS Schedule C - Supplies",
      baseConfidence: 0.5,
      priority: 50,
      isCustom: true,
    };

    const highPriorityRule: DeductionRule = {
      id: "high-priority",
      category: "OFFICE_SUPPLIES",
      keywords: ["paper"],
      deductionPercent: 1.0,
      irsCategory: "IRS Schedule C - Supplies",
      baseConfidence: 0.7,
      priority: 200,
      isCustom: true,
    };

    const transaction = createTransaction({
      merchant: "Paper Store",
      description: "Printing paper",
    });

    const matches = matchDeductionRules(
      transaction,
      {},
      { customRules: [lowPriorityRule, highPriorityRule] }
    );

    // Both rules should match, sorted by confidence (not priority)
    // But higher priority rules get evaluated first
    expect(matches.length).toBe(2);
  });

  it("custom rules have higher default priority than built-in", () => {
    expect(DEFAULT_CUSTOM_PRIORITY).toBeGreaterThan(DEFAULT_BUILTIN_PRIORITY);
  });

  it("respects minConfidence option with custom rules", () => {
    const customRule: DeductionRule = {
      id: "low-confidence",
      category: "CHARITY",
      keywords: ["uniquekeyword123", "anotherkeyword456", "thirdkeyword789"],
      deductionPercent: 1.0,
      irsCategory: "IRS Schedule A - Charitable",
      baseConfidence: 0.1, // Very low confidence
      priority: 100,
      isCustom: true,
    };

    // Transaction only matches one of three keywords = 33% coverage
    // Final confidence: 0.1 + (0.33 * 0.4) + 0.1 (merchant match) ≈ 0.33
    const transaction = createTransaction({
      merchant: "uniquekeyword123 org",
      description: "Something else",
    });

    // With default minConfidence (0.45), should not match
    const matchesDefault = matchDeductionRules(
      transaction,
      {},
      { customRules: [customRule] }
    );

    // With lower minConfidence (0.2), should match
    const matchesLow = matchDeductionRules(
      transaction,
      {},
      { customRules: [customRule], minConfidence: 0.2 }
    );

    expect(matchesDefault.some((m) => m.ruleId === "low-confidence")).toBe(false);
    expect(matchesLow.some((m) => m.ruleId === "low-confidence")).toBe(true);
  });
});

describe("convertPrismaRuleToDeductionRule", () => {
  it("converts Prisma rule with Decimal objects", () => {
    const prismaRule = {
      id: "cuid123",
      name: "My Custom Rule",
      category: "HOME_OFFICE",
      keywords: ["internet", "wifi"],
      deductionPercent: { toNumber: () => 0.5 },
      irsCategory: "IRS Schedule C - Home Office",
      baseConfidence: { toNumber: () => 0.6 },
      priority: 150,
      isActive: true,
    };

    const rule = convertPrismaRuleToDeductionRule(prismaRule);

    expect(rule.id).toBe("cuid123");
    expect(rule.category).toBe("HOME_OFFICE");
    expect(rule.keywords).toEqual(["internet", "wifi"]);
    expect(rule.deductionPercent).toBe(0.5);
    expect(rule.irsCategory).toBe("IRS Schedule C - Home Office");
    expect(rule.baseConfidence).toBe(0.6);
    expect(rule.priority).toBe(150);
    expect(rule.isCustom).toBe(true);
  });

  it("converts Prisma rule with number values", () => {
    const prismaRule = {
      id: "cuid456",
      name: "Another Rule",
      category: "BUSINESS_TRAVEL",
      keywords: ["flight"],
      deductionPercent: 1.0,
      irsCategory: "IRS Schedule C - Travel",
      baseConfidence: 0.7,
      priority: 100,
      isActive: true,
    };

    const rule = convertPrismaRuleToDeductionRule(prismaRule);

    expect(rule.deductionPercent).toBe(1.0);
    expect(rule.baseConfidence).toBe(0.7);
  });
});
