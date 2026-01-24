/**
 * User profile presets for testing different deduction scenarios
 * Each profile affects which transactions are considered deductible
 */

import type { SeedUserProfile } from './types';

/**
 * Freelancer profile - maximum deductions
 * Self-employed with home office, qualifies for most business deductions
 */
export const FREELANCER_PROFILE: SeedUserProfile = {
  isFreelancer: true,
  worksFromHome: true,
  hasHealthInsurance: true,
  country: 'US',
  state: 'CA',
  defaultTaxRate: 0.08625, // SF Bay Area
};

/**
 * W-2 Employee profile - minimal deductions
 * Traditional employee, no home office deductions
 */
export const EMPLOYEE_PROFILE: SeedUserProfile = {
  isFreelancer: false,
  worksFromHome: false,
  hasHealthInsurance: true,
  country: 'US',
  state: 'CA',
  defaultTaxRate: 0.08625,
};

/**
 * Remote worker profile - partial deductions
 * Employee but works from home, some utility deductions
 */
export const REMOTE_WORKER_PROFILE: SeedUserProfile = {
  isFreelancer: false,
  worksFromHome: true,
  hasHealthInsurance: true,
  country: 'US',
  state: 'CA',
  defaultTaxRate: 0.08625,
};

/**
 * Gig worker profile - variable deductions
 * Part-time self-employment, travel-heavy
 */
export const GIG_WORKER_PROFILE: SeedUserProfile = {
  isFreelancer: true,
  worksFromHome: false,
  hasHealthInsurance: false,
  country: 'US',
  state: 'CA',
  defaultTaxRate: 0.08625,
};

/**
 * All available user profiles
 */
export const USER_PROFILES = {
  freelancer: FREELANCER_PROFILE,
  employee: EMPLOYEE_PROFILE,
  remoteWorker: REMOTE_WORKER_PROFILE,
  gigWorker: GIG_WORKER_PROFILE,
} as const;

export type UserProfileKey = keyof typeof USER_PROFILES;

/**
 * Get profile by key with fallback to freelancer
 */
export function getUserProfile(key?: string): SeedUserProfile {
  if (key && key in USER_PROFILES) {
    return USER_PROFILES[key as UserProfileKey];
  }
  return FREELANCER_PROFILE;
}
