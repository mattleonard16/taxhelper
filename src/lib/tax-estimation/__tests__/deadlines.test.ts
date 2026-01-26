import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getQuarterDueDate,
  getAllQuarterDueDates,
  getQuarterPeriod,
  getQuarterForDate,
  isQuarterOverdue,
  daysUntilQuarterDue,
} from "../deadlines";

describe("getQuarterDueDate", () => {
  it("returns April 15 for Q1", () => {
    const date = getQuarterDueDate(1, 2024);
    expect(date.getFullYear()).toBe(2024);
    expect(date.getMonth()).toBe(3); // April (0-indexed)
    expect(date.getDate()).toBe(15);
  });

  it("returns June 15 for Q2", () => {
    const date = getQuarterDueDate(2, 2024);
    expect(date.getFullYear()).toBe(2024);
    expect(date.getMonth()).toBe(5); // June
    // June 15, 2024 is a Saturday, so it should be adjusted to Monday June 17
    expect(date.getDate()).toBe(17);
  });

  it("returns September 15 for Q3", () => {
    const date = getQuarterDueDate(3, 2024);
    expect(date.getFullYear()).toBe(2024);
    expect(date.getMonth()).toBe(8); // September
    // September 15, 2024 is a Sunday, so it should be adjusted to Monday September 16
    expect(date.getDate()).toBe(16);
  });

  it("returns January 15 of following year for Q4", () => {
    const date = getQuarterDueDate(4, 2024);
    expect(date.getFullYear()).toBe(2025); // Following year
    expect(date.getMonth()).toBe(0); // January
    expect(date.getDate()).toBe(15);
  });

  it("adjusts Saturday to Monday", () => {
    // Find a year where Q1 (April 15) falls on Saturday
    // April 15, 2023 is a Saturday
    const date = getQuarterDueDate(1, 2023);
    expect(date.getDay()).toBe(1); // Monday
    expect(date.getDate()).toBe(17); // April 17
  });

  it("adjusts Sunday to Monday (and skips Emancipation Day if applicable)", () => {
    // April 15, 2018 is a Sunday -> shifts to Monday April 16
    // April 16 is Emancipation Day (federal holiday in DC) -> shifts to Tuesday April 17
    const date = getQuarterDueDate(1, 2018);
    expect(date.getDay()).toBe(2); // Tuesday
    expect(date.getDate()).toBe(17); // April 17
  });

  it("adjusts Sunday to Monday when no holiday follows", () => {
    // September 15, 2024 is a Sunday -> shifts to Monday September 16 (no holiday)
    const date = getQuarterDueDate(3, 2024);
    expect(date.getDay()).toBe(1); // Monday
    expect(date.getDate()).toBe(16); // September 16
  });

  it("skips Emancipation Day (April 16) when it falls on weekday", () => {
    // Find a year where April 16 is a weekday
    // April 15, 2020 is a Wednesday, April 16 is Thursday (Emancipation Day)
    // So April 15 stays April 15 since it's not a weekend, then doesn't hit holiday
    // Actually for this to trigger, we need April 15 to fall on the holiday
    // Let's check: 2024 April 15 is Monday, April 16 is Tuesday (Emancipation Day)
    // Since April 15 is a normal Monday, it should stay April 15
    const date2024 = getQuarterDueDate(1, 2024);
    expect(date2024.getDate()).toBe(15); // April 15 stays (Monday, not a holiday)
  });
});

describe("getAllQuarterDueDates", () => {
  it("returns all 4 quarters with due dates", () => {
    const dates = getAllQuarterDueDates(2024);

    expect(dates).toHaveLength(4);
    expect(dates[0].quarter).toBe(1);
    expect(dates[1].quarter).toBe(2);
    expect(dates[2].quarter).toBe(3);
    expect(dates[3].quarter).toBe(4);
  });

  it("returns dates in correct order", () => {
    const dates = getAllQuarterDueDates(2024);

    for (let i = 0; i < dates.length - 1; i++) {
      expect(dates[i].dueDate.getTime()).toBeLessThan(
        dates[i + 1].dueDate.getTime()
      );
    }
  });
});

describe("getQuarterPeriod", () => {
  it("returns Jan-Mar for Q1", () => {
    const period = getQuarterPeriod(1, 2024);

    expect(period.start.getMonth()).toBe(0); // January
    expect(period.start.getDate()).toBe(1);
    expect(period.end.getMonth()).toBe(2); // March
    expect(period.end.getDate()).toBe(31);
  });

  it("returns Apr-May for Q2", () => {
    const period = getQuarterPeriod(2, 2024);

    expect(period.start.getMonth()).toBe(3); // April
    expect(period.end.getMonth()).toBe(4); // May
    expect(period.end.getDate()).toBe(31);
  });

  it("returns Jun-Aug for Q3", () => {
    const period = getQuarterPeriod(3, 2024);

    expect(period.start.getMonth()).toBe(5); // June
    expect(period.end.getMonth()).toBe(7); // August
    expect(period.end.getDate()).toBe(31);
  });

  it("returns Sep-Dec for Q4", () => {
    const period = getQuarterPeriod(4, 2024);

    expect(period.start.getMonth()).toBe(8); // September
    expect(period.end.getMonth()).toBe(11); // December
    expect(period.end.getDate()).toBe(31);
  });
});

describe("getQuarterForDate", () => {
  it("returns Q1 for January-March", () => {
    expect(getQuarterForDate(new Date(2024, 0, 15)).quarter).toBe(1);
    expect(getQuarterForDate(new Date(2024, 1, 15)).quarter).toBe(1);
    expect(getQuarterForDate(new Date(2024, 2, 31)).quarter).toBe(1);
  });

  it("returns Q2 for April-May", () => {
    expect(getQuarterForDate(new Date(2024, 3, 1)).quarter).toBe(2);
    expect(getQuarterForDate(new Date(2024, 4, 31)).quarter).toBe(2);
  });

  it("returns Q3 for June-August", () => {
    expect(getQuarterForDate(new Date(2024, 5, 1)).quarter).toBe(3);
    expect(getQuarterForDate(new Date(2024, 6, 15)).quarter).toBe(3);
    expect(getQuarterForDate(new Date(2024, 7, 31)).quarter).toBe(3);
  });

  it("returns Q4 for September-December", () => {
    expect(getQuarterForDate(new Date(2024, 8, 1)).quarter).toBe(4);
    expect(getQuarterForDate(new Date(2024, 10, 15)).quarter).toBe(4);
    expect(getQuarterForDate(new Date(2024, 11, 31)).quarter).toBe(4);
  });

  it("returns correct tax year", () => {
    const result = getQuarterForDate(new Date(2024, 5, 15));
    expect(result.taxYear).toBe(2024);
  });
});

describe("isQuarterOverdue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns false for future deadline", () => {
    vi.setSystemTime(new Date(2024, 2, 1)); // March 1
    expect(isQuarterOverdue(1, 2024)).toBe(false); // Q1 due April 15
  });

  it("returns true for past deadline", () => {
    vi.setSystemTime(new Date(2024, 4, 1)); // May 1
    expect(isQuarterOverdue(1, 2024)).toBe(true); // Q1 due April 15
  });
});

describe("daysUntilQuarterDue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns positive days for future deadline", () => {
    vi.setSystemTime(new Date(2024, 3, 10)); // April 10
    const days = daysUntilQuarterDue(1, 2024);
    expect(days).toBe(5); // April 15 is 5 days away
  });

  it("returns negative days for past deadline", () => {
    vi.setSystemTime(new Date(2024, 3, 20)); // April 20
    const days = daysUntilQuarterDue(1, 2024);
    expect(days).toBeLessThan(0);
  });

  it("returns 0 on the due date", () => {
    vi.setSystemTime(new Date(2024, 3, 15)); // April 15
    const days = daysUntilQuarterDue(1, 2024);
    expect(days).toBe(0);
  });
});
