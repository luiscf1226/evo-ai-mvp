import type { Plan } from '@/convex/lib/entitlements';

export type BillingAvailability =
  | { status: 'unavailable'; reason: 'missing_api_key' | 'unsupported_platform' | 'not_configured' }
  | { status: 'ready' };

export type PlanOffering = {
  plan: Exclude<Plan, 'free'>;
  packageIdentifier: string;
  productIdentifier: string;
  priceString: string;
  title: string;
};

export type BillingOfferings = {
  available: boolean;
  plans: Partial<Record<Exclude<Plan, 'free'>, PlanOffering>>;
};

export type CustomerEntitlementSnapshot = {
  entitlementIds: string[];
  productId?: string;
  expirationAtMs?: number;
  purchasedAtMs?: number;
  store?: string;
};

export type PurchaseOutcome =
  | { ok: true; plan: Plan; snapshot: CustomerEntitlementSnapshot }
  | { ok: false; code: 'unavailable' | 'cancelled' | 'failed' | 'no_package'; message: string };
