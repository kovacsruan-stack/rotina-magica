export const PREMIUM_PAST_DUE_GRACE_PERIOD_MS = 7 * 24 * 60 * 60 * 1000;

export type BillingPlanTier = 'free' | 'premium';

export interface PastDueEntitlementInput {
  planTier: BillingPlanTier;
  stripePastDueSince?: string;
}

export interface PastDueEntitlementResult {
  planTier: BillingPlanTier;
  stripePastDueSince: string;
  changed: boolean;
}

/**
 * Reconciles payment grace access deterministically.
 * A legacy record without a valid timestamp receives one grace window starting at the current instant.
 */
export function reconcilePastDueEntitlement(
  input: PastDueEntitlementInput,
  now = Date.now()
): PastDueEntitlementResult {
  const parsedPastDueAt = input.stripePastDueSince
    ? new Date(input.stripePastDueSince).getTime()
    : Number.NaN;

  if (!Number.isFinite(parsedPastDueAt)) {
    return {
      planTier: input.planTier,
      stripePastDueSince: new Date(now).toISOString(),
      changed: true
    };
  }

  const expired = now - parsedPastDueAt >= PREMIUM_PAST_DUE_GRACE_PERIOD_MS;
  const nextTier: BillingPlanTier = expired ? 'free' : input.planTier;
  const normalizedDate = new Date(parsedPastDueAt).toISOString();

  return {
    planTier: nextTier,
    stripePastDueSince: normalizedDate,
    changed: nextTier !== input.planTier || normalizedDate !== input.stripePastDueSince
  };
}


/**
 * Stripe may deliver signed webhook events out of order. Ignore state updates
 * older than the most recent event applied to this family.
 */
export function isStripeEventStale(
  lastAppliedCreatedAt?: number,
  eventCreatedAt?: number
): boolean {
  if (
    typeof lastAppliedCreatedAt !== 'number' ||
    !Number.isFinite(lastAppliedCreatedAt) ||
    typeof eventCreatedAt !== 'number' ||
    !Number.isFinite(eventCreatedAt)
  ) {
    return false;
  }
  return eventCreatedAt < lastAppliedCreatedAt;
}


/**
 * Prefer a known subscription-to-family ownership mapping over mutable Stripe metadata.
 * Metadata is needed only for the first event before the subscription ID is persisted.
 */
export function resolveStripeSubscriptionFamilyId(
  persistedFamilyId?: string,
  metadataFamilyId?: string
): string | undefined {
  return persistedFamilyId || metadataFamilyId;
}
