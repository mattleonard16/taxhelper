// @vitest-environment node

import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  receiptExtractionSchema,
  receiptItemSchema,
  validateReceiptExtraction,
  sanitizeReceiptExtraction,
} from '../receipt-validation';

// Mock logger to capture log calls
vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

describe('receiptItemSchema', () => {
  it('validates a valid receipt item', () => {
    const item = {
      description: 'Coffee',
      quantity: 2,
      unitPrice: 4.5,
      total: 9.0,
    };

    const result = receiptItemSchema.safeParse(item);
    expect(result.success).toBe(true);
  });

  it('allows nullable optional fields', () => {
    const item = {
      description: 'Coffee',
      quantity: null,
      unitPrice: null,
      total: null,
    };

    const result = receiptItemSchema.safeParse(item);
    expect(result.success).toBe(true);
  });

  it('requires non-empty description', () => {
    const item = {
      description: '',
      total: 9.0,
    };

    const result = receiptItemSchema.safeParse(item);
    expect(result.success).toBe(false);
  });

  it('rejects description exceeding max length', () => {
    const item = {
      description: 'a'.repeat(501),
      total: 9.0,
    };

    const result = receiptItemSchema.safeParse(item);
    expect(result.success).toBe(false);
  });

  it('rejects negative amounts', () => {
    const item = {
      description: 'Coffee',
      total: -5.0,
    };

    const result = receiptItemSchema.safeParse(item);
    expect(result.success).toBe(false);
  });
});

describe('receiptExtractionSchema', () => {
  const validExtraction = {
    merchant: 'Test Store',
    date: '2024-01-15',
    subtotal: 10.0,
    tax: 1.0,
    total: 11.0,
    items: [{ description: 'Item 1', total: 10.0 }],
    confidence: 0.85,
    category: 'Meals & Entertainment',
    categoryCode: 'MEALS',
    isDeductible: true,
  };

  it('validates a complete valid extraction', () => {
    const result = receiptExtractionSchema.safeParse(validExtraction);
    expect(result.success).toBe(true);
  });

  it('allows null merchant', () => {
    const extraction = { ...validExtraction, merchant: null };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(true);
  });

  it('rejects empty merchant string', () => {
    const extraction = { ...validExtraction, merchant: '' };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(false);
  });

  it('rejects merchant exceeding max length', () => {
    const extraction = { ...validExtraction, merchant: 'a'.repeat(201) };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(false);
  });

  it('allows null date', () => {
    const extraction = { ...validExtraction, date: null };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(true);
  });

  it('rejects future date', () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);
    const extraction = { ...validExtraction, date: futureDate.toISOString() };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('future');
    }
  });

  it('allows date within 1-day buffer', () => {
    const today = new Date().toISOString().split('T')[0];
    const extraction = { ...validExtraction, date: today };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(true);
  });

  it('rejects invalid date string', () => {
    const extraction = { ...validExtraction, date: 'not-a-date' };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(false);
  });

  it('allows null amounts', () => {
    const extraction = {
      ...validExtraction,
      subtotal: null,
      tax: null,
      total: null,
    };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(true);
  });

  it('rejects negative amounts', () => {
    const extraction = { ...validExtraction, total: -10.0 };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(false);
  });

  it('allows zero amounts', () => {
    const extraction = { ...validExtraction, subtotal: 0, tax: 0, total: 0 };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(true);
  });

  it('validates confidence between 0 and 1', () => {
    expect(receiptExtractionSchema.safeParse({ ...validExtraction, confidence: 0 }).success).toBe(true);
    expect(receiptExtractionSchema.safeParse({ ...validExtraction, confidence: 1 }).success).toBe(true);
    expect(receiptExtractionSchema.safeParse({ ...validExtraction, confidence: 0.5 }).success).toBe(true);
  });

  it('rejects confidence outside 0-1 range', () => {
    expect(receiptExtractionSchema.safeParse({ ...validExtraction, confidence: -0.1 }).success).toBe(false);
    expect(receiptExtractionSchema.safeParse({ ...validExtraction, confidence: 1.1 }).success).toBe(false);
    expect(receiptExtractionSchema.safeParse({ ...validExtraction, confidence: 100 }).success).toBe(false);
  });

  it('validates known category codes', () => {
    const codes = ['MEALS', 'TRAVEL', 'OFFICE', 'UTILITIES', 'SERVICES', 'SOFTWARE', 'GROCERIES', 'HEALTHCARE', 'OTHER'];
    for (const code of codes) {
      const extraction = { ...validExtraction, categoryCode: code };
      const result = receiptExtractionSchema.safeParse(extraction);
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid category codes', () => {
    const extraction = { ...validExtraction, categoryCode: 'INVALID_CODE' };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('Invalid category code');
    }
  });

  it('allows optional category fields to be omitted', () => {
    const extraction = {
      merchant: 'Store',
      date: '2024-01-15',
      subtotal: 10,
      tax: 1,
      total: 11,
      items: [],
      confidence: 0.8,
    };
    const result = receiptExtractionSchema.safeParse(extraction);
    expect(result.success).toBe(true);
  });
});

describe('validateReceiptExtraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns valid=true for valid extraction', () => {
    const extraction = {
      merchant: 'Test Store',
      date: '2024-01-15',
      subtotal: 10.0,
      tax: 1.0,
      total: 11.0,
      items: [],
      confidence: 0.85,
    };

    const result = validateReceiptExtraction(extraction);
    expect(result.valid).toBe(true);
    expect(result.data).toBeDefined();
    expect(result.shouldFlagForReview).toBe(false);
  });

  it('returns valid=false and flags for review on invalid data', () => {
    const extraction = {
      merchant: 'Test Store',
      date: '2024-01-15',
      total: -10.0, // Invalid: negative
      items: [],
      confidence: 0.85,
    };

    const result = validateReceiptExtraction(extraction);
    expect(result.valid).toBe(false);
    expect(result.errors).toBeDefined();
    expect(result.shouldFlagForReview).toBe(true);
  });

  it('logs validation failures', async () => {
    const { logger } = await import('@/lib/logger');

    const extraction = {
      merchant: '',
      date: 'invalid-date',
      total: -10.0,
      items: [],
      confidence: 2.0,
    };

    validateReceiptExtraction(extraction, { requestId: 'test-123', userId: 'user-1' });

    expect(logger.warn).toHaveBeenCalledWith(
      'Receipt extraction validation failed',
      expect.objectContaining({
        requestId: 'test-123',
        userId: 'user-1',
        errorCount: expect.any(Number),
        fields: expect.any(Array),
      })
    );
  });
});

describe('sanitizeReceiptExtraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns valid data unchanged', () => {
    const extraction = {
      merchant: 'Test Store',
      date: '2024-01-15',
      subtotal: 10.0,
      tax: 1.0,
      total: 11.0,
      items: [{ description: 'Item 1', total: 10.0 }],
      confidence: 0.85,
      category: 'Meals',
      categoryCode: 'MEALS',
      isDeductible: true,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(false);
    expect(result.invalidFields).toHaveLength(0);
    expect(result.extraction.merchant).toBe('Test Store');
    expect(result.extraction.total).toBe(11.0);
    expect(result.extraction.categoryCode).toBe('MEALS');
  });

  it('sets invalid merchant to null', () => {
    const extraction = {
      merchant: '', // Invalid: empty
      date: '2024-01-15',
      total: 10.0,
      items: [],
      confidence: 0.8,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(true);
    expect(result.invalidFields).toContain('merchant');
    expect(result.extraction.merchant).toBeNull();
  });

  it('sets future date to null', () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);

    const extraction = {
      merchant: 'Store',
      date: futureDate.toISOString(),
      total: 10.0,
      items: [],
      confidence: 0.8,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(true);
    expect(result.invalidFields).toContain('date');
    expect(result.extraction.date).toBeNull();
  });

  it('sets negative amounts to null', () => {
    const extraction = {
      merchant: 'Store',
      date: '2024-01-15',
      subtotal: -5.0,
      tax: -1.0,
      total: -6.0,
      items: [],
      confidence: 0.8,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(true);
    expect(result.invalidFields).toContain('subtotal');
    expect(result.invalidFields).toContain('tax');
    expect(result.invalidFields).toContain('total');
    expect(result.extraction.subtotal).toBeNull();
    expect(result.extraction.tax).toBeNull();
    expect(result.extraction.total).toBeNull();
  });

  it('sets invalid confidence to 0', () => {
    const extraction = {
      merchant: 'Store',
      date: '2024-01-15',
      total: 10.0,
      items: [],
      confidence: 1.5, // Invalid: > 1
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(true);
    expect(result.invalidFields).toContain('confidence');
    expect(result.extraction.confidence).toBe(0);
  });

  it('filters out invalid items', () => {
    const extraction = {
      merchant: 'Store',
      date: '2024-01-15',
      total: 10.0,
      items: [
        { description: 'Valid Item', total: 5.0 },
        { description: '', total: 5.0 }, // Invalid: empty description
        { notDescription: 'Missing description' }, // Invalid: no description
        { description: 'Another Valid', quantity: 2 },
      ],
      confidence: 0.8,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.extraction.items).toHaveLength(2);
    expect(result.extraction.items[0].description).toBe('Valid Item');
    expect(result.extraction.items[1].description).toBe('Another Valid');
  });

  it('drops invalid categoryCode but keeps valid category', () => {
    const extraction = {
      merchant: 'Store',
      date: '2024-01-15',
      total: 10.0,
      items: [],
      confidence: 0.8,
      category: 'Meals & Entertainment',
      categoryCode: 'INVALID_CODE',
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(true);
    expect(result.invalidFields).toContain('categoryCode');
    expect(result.extraction.category).toBe('Meals & Entertainment');
    expect(result.extraction.categoryCode).toBeUndefined();
  });

  it('truncates long descriptions in items', () => {
    const longDescription = 'a'.repeat(600);
    const extraction = {
      merchant: 'Store',
      date: '2024-01-15',
      total: 10.0,
      items: [{ description: longDescription, total: 10.0 }],
      confidence: 0.8,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.extraction.items[0].description).toHaveLength(500);
  });

  it('logs sanitization with invalid fields', async () => {
    const { logger } = await import('@/lib/logger');

    const extraction = {
      merchant: '',
      date: 'invalid',
      total: -10.0,
      items: [],
      confidence: 2.0,
    };

    sanitizeReceiptExtraction(extraction, { requestId: 'req-1', userId: 'user-1' });

    expect(logger.warn).toHaveBeenCalledWith(
      'Receipt extraction sanitized with invalid fields',
      expect.objectContaining({
        requestId: 'req-1',
        userId: 'user-1',
        invalidFields: expect.arrayContaining(['merchant', 'date', 'total', 'confidence']),
      })
    );
  });

  it('handles null and undefined values gracefully', () => {
    const extraction = {
      merchant: null,
      date: null,
      subtotal: null,
      tax: null,
      total: null,
      items: [],
      confidence: 0.5,
    };

    const result = sanitizeReceiptExtraction(extraction);
    expect(result.hadErrors).toBe(false);
    expect(result.extraction.merchant).toBeNull();
    expect(result.extraction.date).toBeNull();
  });

  it('handles non-object input gracefully', () => {
    const result = sanitizeReceiptExtraction(null);
    expect(result.extraction.merchant).toBeNull();
    expect(result.extraction.confidence).toBe(0);
    expect(result.extraction.items).toEqual([]);
  });
});
