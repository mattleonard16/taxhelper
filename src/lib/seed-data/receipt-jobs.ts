/**
 * Receipt job seed data covering all processing statuses
 * Demonstrates the full receipt processing pipeline
 */

import type { SeedReceiptJob } from './types';

/**
 * Receipt jobs at various stages of processing
 * Covers: QUEUED, PROCESSING, NEEDS_REVIEW, COMPLETED, CONFIRMED, FAILED
 */
export const SEED_RECEIPT_JOBS: SeedReceiptJob[] = [
  // =====================================================
  // QUEUED: Waiting to be processed
  // =====================================================
  {
    daysAgo: 0,
    originalName: 'receipt_target_jan24.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1245000,
    status: 'QUEUED',
  },
  {
    daysAgo: 0,
    originalName: 'lunch_receipt.png',
    mimeType: 'image/png',
    fileSize: 890000,
    status: 'QUEUED',
  },

  // =====================================================
  // PROCESSING: Currently being extracted by LLM
  // =====================================================
  {
    daysAgo: 0,
    originalName: 'costco_bulk_order.jpg',
    mimeType: 'image/jpeg',
    fileSize: 2100000,
    status: 'PROCESSING',
  },

  // =====================================================
  // NEEDS_REVIEW: Low confidence extraction requiring user review
  // =====================================================
  {
    daysAgo: 1,
    originalName: 'blurry_receipt_scan.jpg',
    mimeType: 'image/jpeg',
    fileSize: 450000,
    status: 'NEEDS_REVIEW',
    merchant: 'Unknown Store',
    totalAmount: 45.99,
    taxAmount: 3.97,
    category: 'Other',
    categoryCode: 'OTHER',
    extractionConfidence: 0.42,
    ocrConfidence: 0.35,
    items: [
      { description: 'Item 1', total: 20.00 },
      { description: 'Item 2', total: 22.02 },
    ],
  },
  {
    daysAgo: 2,
    originalName: 'faded_thermal_receipt.jpg',
    mimeType: 'image/jpeg',
    fileSize: 320000,
    status: 'NEEDS_REVIEW',
    merchant: 'Restaurant',
    totalAmount: 67.50,
    taxAmount: 5.82,
    category: 'Meals & Entertainment',
    categoryCode: 'MEALS',
    extractionConfidence: 0.55,
    ocrConfidence: 0.48,
  },

  // =====================================================
  // COMPLETED: High confidence, ready to confirm
  // =====================================================
  {
    daysAgo: 1,
    originalName: 'amazon_order_receipt.pdf',
    mimeType: 'application/pdf',
    fileSize: 156000,
    status: 'COMPLETED',
    merchant: 'Amazon',
    totalAmount: 127.50,
    taxAmount: 10.99,
    category: 'Office Supplies',
    categoryCode: 'OFFICE',
    isDeductible: true,
    extractionConfidence: 0.94,
    ocrConfidence: 0.98,
    items: [
      { description: 'Wireless Mouse', quantity: 1, unitPrice: 29.99, total: 29.99 },
      { description: 'USB-C Hub', quantity: 1, unitPrice: 45.99, total: 45.99 },
      { description: 'Desk Organizer', quantity: 2, unitPrice: 22.50, total: 45.00 },
    ],
  },
  {
    daysAgo: 2,
    originalName: 'uber_trip_receipt.png',
    mimeType: 'image/png',
    fileSize: 420000,
    status: 'COMPLETED',
    merchant: 'Uber',
    totalAmount: 34.50,
    taxAmount: 0,
    category: 'Travel',
    categoryCode: 'TRAVEL',
    isDeductible: true,
    extractionConfidence: 0.91,
    ocrConfidence: 0.95,
  },
  {
    daysAgo: 3,
    originalName: 'whole_foods_groceries.jpg',
    mimeType: 'image/jpeg',
    fileSize: 1800000,
    status: 'COMPLETED',
    merchant: 'Whole Foods Market',
    totalAmount: 89.45,
    taxAmount: 1.79,
    category: 'Groceries',
    categoryCode: 'GROCERIES',
    isDeductible: false,
    extractionConfidence: 0.88,
    ocrConfidence: 0.92,
    items: [
      { description: 'Organic Produce', total: 24.50 },
      { description: 'Dairy Items', total: 18.99 },
      { description: 'Bakery', total: 12.50 },
      { description: 'Meat & Seafood', total: 31.67 },
    ],
  },

  // =====================================================
  // CONFIRMED: Transaction created from receipt
  // =====================================================
  {
    daysAgo: 4,
    originalName: 'starbucks_mobile_receipt.jpg',
    mimeType: 'image/jpeg',
    fileSize: 580000,
    status: 'CONFIRMED',
    merchant: 'Starbucks',
    totalAmount: 8.15,
    taxAmount: 0.65,
    category: 'Meals & Entertainment',
    categoryCode: 'MEALS',
    isDeductible: false,
    extractionConfidence: 0.89,
    ocrConfidence: 0.93,
    items: [
      { description: 'Grande Latte', quantity: 1, unitPrice: 5.95, total: 5.95 },
      { description: 'Blueberry Muffin', quantity: 1, unitPrice: 1.55, total: 1.55 },
    ],
  },
  {
    daysAgo: 5,
    originalName: 'office_depot_supplies.pdf',
    mimeType: 'application/pdf',
    fileSize: 245000,
    status: 'CONFIRMED',
    merchant: 'Office Depot',
    totalAmount: 156.78,
    taxAmount: 13.51,
    category: 'Office Supplies',
    categoryCode: 'OFFICE',
    isDeductible: true,
    extractionConfidence: 0.96,
    ocrConfidence: 0.99,
  },
  {
    daysAgo: 7,
    originalName: 'gas_station_chevron.jpg',
    mimeType: 'image/jpeg',
    fileSize: 720000,
    status: 'CONFIRMED',
    merchant: 'Chevron',
    totalAmount: 68.45,
    taxAmount: 3.50,
    category: 'Travel',
    categoryCode: 'TRAVEL',
    isDeductible: false,
    extractionConfidence: 0.85,
    ocrConfidence: 0.88,
  },

  // =====================================================
  // FAILED: Processing errors
  // =====================================================
  {
    daysAgo: 3,
    originalName: 'corrupted_image.jpg',
    mimeType: 'image/jpeg',
    fileSize: 50000,
    status: 'FAILED',
    lastError: 'Unable to extract text from image - file appears corrupted',
  },
  {
    daysAgo: 6,
    originalName: 'blank_page_scan.pdf',
    mimeType: 'application/pdf',
    fileSize: 12000,
    status: 'FAILED',
    lastError: 'No text content detected in document',
  },
];

/**
 * Get receipt jobs filtered by status
 */
export function getReceiptJobsByStatus(status: SeedReceiptJob['status']): SeedReceiptJob[] {
  return SEED_RECEIPT_JOBS.filter(job => job.status === status);
}

/**
 * Get count summary of receipt jobs by status
 */
export function getReceiptJobStatusCounts(): Record<string, number> {
  return SEED_RECEIPT_JOBS.reduce((acc, job) => {
    acc[job.status] = (acc[job.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
}
