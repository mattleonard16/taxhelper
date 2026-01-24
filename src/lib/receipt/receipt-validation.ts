/**
 * Zod validation schemas for receipt extraction data.
 * Validates extracted receipt data before persisting to ensure data quality.
 */

import { z } from 'zod';
import { logger } from '@/lib/logger';
import { CATEGORY_CODES } from '@/lib/categories';

/**
 * Receipt item validation schema
 */
export const receiptItemSchema = z.object({
  description: z.string().min(1).max(500),
  quantity: z.number().nonnegative().nullable().optional(),
  unitPrice: z.number().nonnegative().nullable().optional(),
  total: z.number().nonnegative().nullable().optional(),
});

/**
 * Main receipt extraction validation schema
 */
export const receiptExtractionSchema = z.object({
  merchant: z.string().min(1).max(200).nullable(),
  date: z
    .string()
    .nullable()
    .refine(
      (d) => {
        if (d === null) return true;
        const parsed = new Date(d);
        if (Number.isNaN(parsed.getTime())) return false;
        // Date cannot be in the future (with 1-day buffer for timezone issues)
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return parsed <= tomorrow;
      },
      { message: 'Date must be valid and not in the future' }
    ),
  subtotal: z.number().nonnegative().nullable(),
  tax: z.number().nonnegative().nullable(),
  total: z.number().nonnegative().nullable(),
  items: z.array(receiptItemSchema),
  confidence: z.number().min(0).max(1),
  category: z.string().max(100).optional(),
  categoryCode: z
    .string()
    .refine(
      (code) => CATEGORY_CODES.includes(code as typeof CATEGORY_CODES[number]),
      { message: 'Invalid category code' }
    )
    .optional(),
  isDeductible: z.boolean().optional(),
});

export type ValidatedReceiptExtraction = z.infer<typeof receiptExtractionSchema>;

export interface ValidationResult {
  valid: boolean;
  data?: ValidatedReceiptExtraction;
  errors?: z.ZodIssue[];
  shouldFlagForReview: boolean;
}

/**
 * Validates receipt extraction data.
 *
 * @param data - Raw extraction data to validate
 * @param options - Validation options
 * @returns ValidationResult with parsed data or errors
 */
export function validateReceiptExtraction(
  data: unknown,
  options: { requestId?: string; userId?: string } = {}
): ValidationResult {
  const result = receiptExtractionSchema.safeParse(data);

  if (result.success) {
    return {
      valid: true,
      data: result.data,
      shouldFlagForReview: false,
    };
  }

  // Log validation failures for monitoring
  logger.warn('Receipt extraction validation failed', {
    requestId: options.requestId,
    userId: options.userId,
    errorCount: result.error.issues.length,
    fields: result.error.issues.map((e) => e.path.join('.')),
  });

  return {
    valid: false,
    errors: result.error.issues,
    shouldFlagForReview: true,
  };
}

/**
 * Validates and sanitizes receipt extraction, returning safe defaults for invalid fields.
 * Used when we want to proceed with partial data rather than rejecting entirely.
 *
 * @param data - Raw extraction data
 * @param options - Validation options
 * @returns Sanitized extraction data with invalid fields set to null/defaults
 */
export function sanitizeReceiptExtraction(
  data: unknown,
  options: { requestId?: string; userId?: string } = {}
): { extraction: ValidatedReceiptExtraction; hadErrors: boolean; invalidFields: string[] } {
  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const invalidFields: string[] = [];

  // Validate merchant
  let merchant: string | null = null;
  if (typeof record.merchant === 'string' && record.merchant.length > 0 && record.merchant.length <= 200) {
    merchant = record.merchant;
  } else if (record.merchant !== null && record.merchant !== undefined) {
    invalidFields.push('merchant');
  }

  // Validate date
  let date: string | null = null;
  if (typeof record.date === 'string') {
    const parsed = new Date(record.date);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (!Number.isNaN(parsed.getTime()) && parsed <= tomorrow) {
      date = record.date;
    } else {
      invalidFields.push('date');
    }
  } else if (record.date !== null && record.date !== undefined) {
    invalidFields.push('date');
  }

  // Validate numeric amounts
  const subtotal = validateNonnegativeNumber(record.subtotal, 'subtotal', invalidFields);
  const tax = validateNonnegativeNumber(record.tax, 'tax', invalidFields);
  const total = validateNonnegativeNumber(record.total, 'total', invalidFields);

  // Validate confidence
  let confidence = 0;
  if (typeof record.confidence === 'number' && record.confidence >= 0 && record.confidence <= 1) {
    confidence = record.confidence;
  } else if (record.confidence !== null && record.confidence !== undefined) {
    invalidFields.push('confidence');
  }

  // Validate items
  const items: z.infer<typeof receiptItemSchema>[] = [];
  if (Array.isArray(record.items)) {
    for (const item of record.items) {
      const validatedItem = validateReceiptItem(item);
      if (validatedItem) {
        items.push(validatedItem);
      }
    }
  }

  // Validate category fields
  let category: string | undefined;
  if (typeof record.category === 'string' && record.category.length <= 100) {
    category = record.category;
  } else if (record.category !== null && record.category !== undefined) {
    invalidFields.push('category');
  }

  let categoryCode: string | undefined;
  if (
    typeof record.categoryCode === 'string' &&
    CATEGORY_CODES.includes(record.categoryCode as typeof CATEGORY_CODES[number])
  ) {
    categoryCode = record.categoryCode;
  } else if (record.categoryCode !== null && record.categoryCode !== undefined) {
    invalidFields.push('categoryCode');
  }

  let isDeductible: boolean | undefined;
  if (typeof record.isDeductible === 'boolean') {
    isDeductible = record.isDeductible;
  }

  const hadErrors = invalidFields.length > 0;

  if (hadErrors) {
    logger.warn('Receipt extraction sanitized with invalid fields', {
      requestId: options.requestId,
      userId: options.userId,
      invalidFields,
    });
  }

  return {
    extraction: {
      merchant,
      date,
      subtotal,
      tax,
      total,
      items,
      confidence,
      category,
      categoryCode,
      isDeductible,
    },
    hadErrors,
    invalidFields,
  };
}

function validateNonnegativeNumber(
  value: unknown,
  fieldName: string,
  invalidFields: string[]
): number | null {
  if (typeof value === 'number' && !Number.isNaN(value) && value >= 0) {
    return value;
  }
  if (value !== null && value !== undefined) {
    invalidFields.push(fieldName);
  }
  return null;
}

function validateReceiptItem(item: unknown): z.infer<typeof receiptItemSchema> | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as Record<string, unknown>;

  if (typeof record.description !== 'string' || record.description.length === 0) {
    return null;
  }

  return {
    description: record.description.slice(0, 500),
    quantity: validateOptionalNonnegativeNumber(record.quantity),
    unitPrice: validateOptionalNonnegativeNumber(record.unitPrice),
    total: validateOptionalNonnegativeNumber(record.total),
  };
}

function validateOptionalNonnegativeNumber(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return value as null | undefined;
  if (typeof value === 'number' && !Number.isNaN(value) && value >= 0) return value;
  return null;
}
