/**
 * Quarterly tax payment deadlines
 * IRS quarterly estimated tax due dates
 */

export type QuarterDeadline = {
  quarter: 1 | 2 | 3 | 4;
  /** Month of the due date (1-indexed) */
  month: number;
  /** Day of the due date */
  day: number;
  /** Income period this payment covers (start month, 1-indexed) */
  periodStartMonth: number;
  /** Income period this payment covers (end month, 1-indexed) */
  periodEndMonth: number;
};

/**
 * Standard IRS quarterly estimated tax due dates
 * Note: If the date falls on a weekend or holiday, the deadline shifts to the next business day
 */
export const QUARTERLY_DEADLINES: QuarterDeadline[] = [
  { quarter: 1, month: 4, day: 15, periodStartMonth: 1, periodEndMonth: 3 },   // Apr 15 - covers Jan-Mar
  { quarter: 2, month: 6, day: 15, periodStartMonth: 4, periodEndMonth: 5 },   // Jun 15 - covers Apr-May
  { quarter: 3, month: 9, day: 15, periodStartMonth: 6, periodEndMonth: 8 },   // Sep 15 - covers Jun-Aug
  { quarter: 4, month: 1, day: 15, periodStartMonth: 9, periodEndMonth: 12 },  // Jan 15 (next year) - covers Sep-Dec
];

/**
 * Federal holidays that can affect tax deadlines
 * These are fixed-date holidays that commonly impact quarterly payment due dates
 * Note: Holidays like MLK Day that fall on variable dates are not included
 */
type FederalHoliday = {
  month: number;
  day: number;
  name: string;
};

const FEDERAL_HOLIDAYS: FederalHoliday[] = [
  { month: 4, day: 16, name: "Emancipation Day (DC)" }, // Can shift Apr 15 deadline
  // Note: Jan 15 (Q4) could be affected by MLK Day but it's variable (3rd Monday)
];

/**
 * Checks if a date falls on a known federal holiday
 */
function isFederalHoliday(date: Date): boolean {
  const month = date.getMonth() + 1; // Convert to 1-indexed
  const day = date.getDate();
  return FEDERAL_HOLIDAYS.some((h) => h.month === month && h.day === day);
}

/**
 * Gets the due date for a specific quarter
 * Handles the Q4 case where the due date is in the following year
 */
export function getQuarterDueDate(quarter: 1 | 2 | 3 | 4, taxYear: number): Date {
  const deadline = QUARTERLY_DEADLINES.find(d => d.quarter === quarter);
  if (!deadline) {
    throw new Error(`Invalid quarter: ${quarter}`);
  }

  const year = quarter === 4 ? taxYear + 1 : taxYear;
  const date = new Date(year, deadline.month - 1, deadline.day);

  // Adjust for weekends and federal holidays (shift to next business day)
  let maxIterations = 7; // Prevent infinite loop
  while (maxIterations > 0) {
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0) {
      // Sunday -> Monday
      date.setDate(date.getDate() + 1);
    } else if (dayOfWeek === 6) {
      // Saturday -> Monday
      date.setDate(date.getDate() + 2);
    } else if (isFederalHoliday(date)) {
      // Holiday -> next day
      date.setDate(date.getDate() + 1);
    } else {
      break; // Valid business day
    }
    maxIterations--;
  }

  return date;
}

/**
 * Gets all quarterly due dates for a tax year
 */
export function getAllQuarterDueDates(taxYear: number): Array<{ quarter: 1 | 2 | 3 | 4; dueDate: Date }> {
  return ([1, 2, 3, 4] as const).map(quarter => ({
    quarter,
    dueDate: getQuarterDueDate(quarter, taxYear),
  }));
}

/**
 * Gets the income period covered by a quarter
 */
export function getQuarterPeriod(quarter: 1 | 2 | 3 | 4, taxYear: number): { start: Date; end: Date } {
  const deadline = QUARTERLY_DEADLINES.find(d => d.quarter === quarter);
  if (!deadline) {
    throw new Error(`Invalid quarter: ${quarter}`);
  }

  const start = new Date(taxYear, deadline.periodStartMonth - 1, 1);
  const endMonth = deadline.periodEndMonth;
  const end = new Date(taxYear, endMonth, 0); // Last day of the end month

  return { start, end };
}

/**
 * Determines which quarter a date falls into for payment purposes
 */
export function getQuarterForDate(date: Date): { quarter: 1 | 2 | 3 | 4; taxYear: number } {
  const month = date.getMonth() + 1; // 1-indexed
  const year = date.getFullYear();

  if (month >= 1 && month <= 3) {
    return { quarter: 1, taxYear: year };
  } else if (month >= 4 && month <= 5) {
    return { quarter: 2, taxYear: year };
  } else if (month >= 6 && month <= 8) {
    return { quarter: 3, taxYear: year };
  } else {
    return { quarter: 4, taxYear: year };
  }
}

/**
 * Gets the current quarter based on today's date
 */
export function getCurrentQuarter(): { quarter: 1 | 2 | 3 | 4; taxYear: number } {
  return getQuarterForDate(new Date());
}

/**
 * Checks if a quarterly payment deadline has passed
 */
export function isQuarterOverdue(quarter: 1 | 2 | 3 | 4, taxYear: number): boolean {
  const dueDate = getQuarterDueDate(quarter, taxYear);
  return new Date() > dueDate;
}

/**
 * Gets the number of days until a quarterly payment is due
 * Returns negative number if overdue
 */
export function daysUntilQuarterDue(quarter: 1 | 2 | 3 | 4, taxYear: number): number {
  const dueDate = getQuarterDueDate(quarter, taxYear);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  dueDate.setHours(0, 0, 0, 0);

  const diffMs = dueDate.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Gets upcoming quarterly deadlines (unpaid quarters with future or recent due dates)
 */
export function getUpcomingDeadlines(taxYear: number): Array<{
  quarter: 1 | 2 | 3 | 4;
  dueDate: Date;
  daysUntilDue: number;
  isOverdue: boolean;
}> {
  return ([1, 2, 3, 4] as const).map(quarter => {
    const dueDate = getQuarterDueDate(quarter, taxYear);
    const days = daysUntilQuarterDue(quarter, taxYear);
    return {
      quarter,
      dueDate,
      daysUntilDue: days,
      isOverdue: days < 0,
    };
  });
}
