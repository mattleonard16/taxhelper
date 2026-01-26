/**
 * Request validation schemas using Zod
 * Provides runtime validation for API request bodies
 */

import { z } from 'zod';
import { CATEGORY_CODES } from './categories';

// Transaction type enum matching Prisma
export const TransactionTypeSchema = z.enum(['SALES_TAX', 'INCOME_TAX', 'INCOME', 'OTHER']);
export type TransactionType = z.infer<typeof TransactionTypeSchema>;

// Transaction priority enum matching Prisma
export const TransactionPrioritySchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);
export type TransactionPriority = z.infer<typeof TransactionPrioritySchema>;

// Date schema that accepts YYYY-MM-DD (from HTML date inputs) or full ISO datetime
export const dateStringSchema = z.string().refine(
    (val) => {
        // Accept YYYY-MM-DD or full ISO datetime
        const dateOnlyRegex = /^\d{4}-\d{2}-\d{2}$/;
        const isoDatetimeRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
        return dateOnlyRegex.test(val) || isoDatetimeRegex.test(val);
    },
    { message: 'Invalid date format. Use YYYY-MM-DD or ISO 8601 format.' }
);

// Create transaction request
export const createTransactionSchema = z.object({
    date: dateStringSchema,
    type: TransactionTypeSchema,
    description: z.string().max(500).nullish(),
    merchant: z.string().max(200).nullish(),
    totalAmount: z.number().positive({ message: 'Total amount must be positive' }),
    taxAmount: z.number().nonnegative({ message: 'Tax amount cannot be negative' }),
    currency: z.string().length(3).default('USD'),
    receiptPath: z.string().max(500).nullish(),
    receiptName: z.string().max(200).nullish(),
    priority: TransactionPrioritySchema.default('MEDIUM'),
});
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

// Update transaction request (all fields optional)
export const updateTransactionSchema = z.object({
    date: dateStringSchema.optional(),
    type: TransactionTypeSchema.optional(),
    description: z.string().max(500).nullish(),
    merchant: z.string().max(200).nullish(),
    totalAmount: z.number().positive().optional(),
    taxAmount: z.number().nonnegative().optional(),
    currency: z.string().length(3).optional(),
    receiptPath: z.string().max(500).nullish(),
    receiptName: z.string().max(200).nullish(),
    priority: TransactionPrioritySchema.optional(),
});
export type UpdateTransactionInput = z.infer<typeof updateTransactionSchema>;

// Create template request
export const createTemplateSchema = z.object({
    label: z.string().min(1, 'Label is required').max(100),
    merchant: z.string().max(200).nullish(),
    taxRate: z.number().min(0).max(1, 'Tax rate must be between 0 and 1 (e.g., 0.08 for 8%)'),
    type: TransactionTypeSchema,
    isDefault: z.boolean().default(false),
});
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;

// Update template request
export const updateTemplateSchema = z.object({
    label: z.string().min(1).max(100).optional(),
    merchant: z.string().max(200).nullish(),
    taxRate: z.number().min(0).max(1).optional(),
    type: TransactionTypeSchema.optional(),
    isDefault: z.boolean().optional(),
});
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;

// Normalize empty strings to undefined
const emptyToUndefined = (val: unknown) => {
    if (val === '' || val === null) return undefined;
    return val;
};

// Coerce to number, treating NaN as undefined
const coerceNumberOrUndefined = z.preprocess((val) => {
    if (val === '' || val === null || val === undefined) return undefined;
    const num = Number(val);
    if (Number.isNaN(num)) return undefined;
    return num;
}, z.number().nonnegative().optional());

// Valid category codes - imported from centralized categories.ts
export const VALID_CATEGORY_CODES = CATEGORY_CODES;
export const CategoryCodeSchema = z.enum(CATEGORY_CODES);

// Query params for transactions list - accepts YYYY-MM-DD
export const transactionQuerySchema = z.object({
    from: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
    to: z.preprocess(emptyToUndefined, dateStringSchema.optional()),
    type: z.preprocess(emptyToUndefined, TransactionTypeSchema.optional()),
    search: z.preprocess(emptyToUndefined, z.string().max(200).optional()),
    minAmount: coerceNumberOrUndefined,
    maxAmount: coerceNumberOrUndefined,
    category: z.preprocess(emptyToUndefined, CategoryCodeSchema.optional()),
    isDeductible: z.preprocess(
        (val) => {
            if (val === '' || val === null || val === undefined) return undefined;
            if (val === 'true') return true;
            if (val === 'false') return false;
            return undefined;
        },
        z.boolean().optional()
    ),
    priority: z.preprocess(emptyToUndefined, TransactionPrioritySchema.optional()),
    ids: z.preprocess(
        (val) => {
            if (typeof val !== 'string' || val.trim() === '') return undefined;

            const ids = val
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);

            return ids.length > 0 ? ids : undefined;
        },
        z.array(z.string().min(1)).max(200).optional()
    ),
    page: z.preprocess(
        (val) => (val === '' || val === null || val === undefined ? 1 : val),
        z.coerce.number().int().positive().default(1)
    ),
    limit: z.preprocess(
        (val) => (val === '' || val === null || val === undefined ? 20 : val),
        z.coerce.number().int().positive().max(100).default(20)
    ),
}).superRefine((data, ctx) => {
    // Validate date range: from must not be after to
    if (data.from && data.to) {
        const fromDate = new Date(data.from);
        const toDate = new Date(data.to);
        if (fromDate > toDate) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'from date cannot be after to date',
                path: ['from'],
            });
        }
    }
    // Validate amount range: min must not exceed max
    if (data.minAmount !== undefined && data.maxAmount !== undefined) {
        if (data.minAmount > data.maxAmount) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'minAmount cannot exceed maxAmount',
                path: ['minAmount'],
            });
        }
    }
});
export type TransactionQueryInput = z.infer<typeof transactionQuerySchema>;

// Summary query params - accepts YYYY-MM-DD
export const summaryQuerySchema = z.object({
    from: dateStringSchema.optional(),
    to: dateStringSchema.optional(),
});
export type SummaryQueryInput = z.infer<typeof summaryQuerySchema>;

// Insights query params
export const insightsQuerySchema = z.object({
    range: z.coerce.number().int().positive().max(365).default(30),
});
export type InsightsQueryInput = z.infer<typeof insightsQuerySchema>;

export const insightStateSchema = z
    .object({
        dismissed: z.boolean().optional(),
        pinned: z.boolean().optional(),
    })
    .refine((data) => data.dismissed !== undefined || data.pinned !== undefined, {
        message: "At least one of dismissed or pinned must be provided",
    });
export type InsightStateInput = z.infer<typeof insightStateSchema>;

// YoY insights query params
export const yoyQuerySchema = z.object({
    years: z.coerce.number().int().min(1).max(5).default(1),
});
export type YoyQueryInput = z.infer<typeof yoyQuerySchema>;

// =============================================================================
// Custom Deduction Rules (Feature 1)
// =============================================================================

export const DeductionCategorySchema = z.enum([
    'HOME_OFFICE',
    'BUSINESS_TRAVEL',
    'OFFICE_SUPPLIES',
    'PROFESSIONAL_DEVELOPMENT',
    'HEALTH',
    'CHARITY',
]);
export type DeductionCategoryType = z.infer<typeof DeductionCategorySchema>;

export const createDeductionRuleSchema = z.object({
    name: z.string().min(1, 'Name is required').max(100),
    category: DeductionCategorySchema,
    keywords: z.array(z.string().min(1).max(50)).min(1, 'At least one keyword required').max(20),
    deductionPercent: z.number().min(0).max(1, 'Deduction percent must be between 0 and 1'),
    irsCategory: z.string().min(1).max(200),
    baseConfidence: z.number().min(0).max(1).default(0.5),
    priority: z.number().int().min(0).max(1000).default(100),
    isActive: z.boolean().default(true),
});
export type CreateDeductionRuleInput = z.infer<typeof createDeductionRuleSchema>;

export const updateDeductionRuleSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    category: DeductionCategorySchema.optional(),
    keywords: z.array(z.string().min(1).max(50)).min(1).max(20).optional(),
    deductionPercent: z.number().min(0).max(1).optional(),
    irsCategory: z.string().min(1).max(200).optional(),
    baseConfidence: z.number().min(0).max(1).optional(),
    priority: z.number().int().min(0).max(1000).optional(),
    isActive: z.boolean().optional(),
});
export type UpdateDeductionRuleInput = z.infer<typeof updateDeductionRuleSchema>;

// =============================================================================
// Tax Profile (Feature 3)
// =============================================================================

export const FilingStatusSchema = z.enum([
    'SINGLE',
    'MARRIED_FILING_JOINTLY',
    'MARRIED_FILING_SEPARATELY',
    'HEAD_OF_HOUSEHOLD',
]);
export type FilingStatusType = z.infer<typeof FilingStatusSchema>;

export const SafeHarborMethodSchema = z.enum([
    'PRIOR_YEAR_100',
    'PRIOR_YEAR_110',
    'CURRENT_YEAR_90',
]);
export type SafeHarborMethodType = z.infer<typeof SafeHarborMethodSchema>;

const STATE_CODES = [
    'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
    'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
    'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
    'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
    'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
] as const;

export const updateTaxProfileSchema = z.object({
    filingStatus: FilingStatusSchema.optional(),
    stateTaxRate: z.number().min(0).max(0.15).nullish(),
    stateCode: z.enum(STATE_CODES).nullish(),
    isSelfEmployed: z.boolean().optional(),
    priorYearTax: z.number().min(0).nullish(),
    priorYearAGI: z.number().min(0).nullish(),
});
export type UpdateTaxProfileInput = z.infer<typeof updateTaxProfileSchema>;

// =============================================================================
// Quarterly Payments (Feature 3)
// =============================================================================

export const createQuarterlyPaymentSchema = z.object({
    taxYear: z.number().int().min(2020).max(2030),
    quarter: z.number().int().min(1).max(4),
    paidAmount: z.number().min(0),
    paidDate: dateStringSchema.optional(),
    paymentMethod: z.string().max(50).optional(),
    confirmationNum: z.string().max(100).optional(),
    notes: z.string().max(500).optional(),
});
export type CreateQuarterlyPaymentInput = z.infer<typeof createQuarterlyPaymentSchema>;

export const updateQuarterlyPaymentSchema = z.object({
    paidAmount: z.number().min(0).optional(),
    paidDate: dateStringSchema.nullish(),
    paymentMethod: z.string().max(50).nullish(),
    confirmationNum: z.string().max(100).nullish(),
    notes: z.string().max(500).nullish(),
});
export type UpdateQuarterlyPaymentInput = z.infer<typeof updateQuarterlyPaymentSchema>;

export const quarterlyEstimatesQuerySchema = z.object({
    taxYear: z.coerce.number().int().min(2020).max(2030).optional(),
});
export type QuarterlyEstimatesQueryInput = z.infer<typeof quarterlyEstimatesQuerySchema>;

/**
 * Parses and validates request body with a Zod schema
 * Returns a result object with either data or error
 */
export function parseBody<T extends z.ZodSchema>(
    schema: T,
    data: unknown
): { success: true; data: z.infer<T> } | { success: false; error: string } {
    const result = schema.safeParse(data);

    if (!result.success) {
        const issues = result.error.issues;
        const errorMessages = issues.map(issue => {
            const path = issue.path.join('.');
            return path ? `${path}: ${issue.message}` : issue.message;
        });
        return { success: false, error: errorMessages.join('; ') };
    }

    return { success: true, data: result.data };
}

/**
 * Parses URL search params with a Zod schema
 */
export function parseQuery<T extends z.ZodSchema>(
    schema: T,
    searchParams: URLSearchParams
): { success: true; data: z.infer<T> } | { success: false; error: string } {
    const params: Record<string, string> = {};
    searchParams.forEach((value, key) => {
        params[key] = value;
    });

    return parseBody(schema, params);
}
