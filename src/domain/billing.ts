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


export function isStripeSubscriptionTerminalStatus(status?: string): boolean {
  return ['canceled', 'cancelled', 'incomplete_expired'].includes(status?.trim().toLowerCase() || '');
}

export type FamilyDeletionBillingCheck =
  | { allowed: true; requiresCancellation: boolean }
  | { allowed: false; reason: string };

/** Prevent deleting family data when a potentially paid subscription cannot be identified/cancelled. */
export function checkFamilyDeletionBillingState(
  status: string | undefined,
  subscriptionId: string | undefined
): FamilyDeletionBillingCheck {
  const normalizedStatus = status?.trim().toLowerCase() || 'inactive';
  // "inactive" is an app-level normalized status and may still have a live/incomplete Stripe ID.
  const potentiallyActive = normalizedStatus === 'active' || normalizedStatus === 'past_due';

  if (potentiallyActive && !subscriptionId?.trim()) {
    return {
      allowed: false,
      reason: 'Não foi possível identificar a assinatura vinculada a esta conta.'
    };
  }

  return {
    allowed: true,
    requiresCancellation: Boolean(subscriptionId?.trim() && !isStripeSubscriptionTerminalStatus(normalizedStatus))
  };
}


export type CheckoutSubscriptionBlockReason = 'active' | 'past_due' | 'pending';

/**
 * Do not create a second subscription while a previously created Stripe subscription ID
 * remains attached to the family, even if its webhook status is not yet reconciled.
 */
export function getCheckoutSubscriptionBlockReason(
  status: string | undefined,
  subscriptionId: string | undefined
): CheckoutSubscriptionBlockReason | undefined {
  // An active/past-due entitlement without its Stripe ID is an inconsistent state,
  // not permission to create another paid subscription.
  if (status === 'active') return 'active';
  if (status === 'past_due') return 'past_due';
  if (subscriptionId?.trim()) return 'pending';
  return undefined;
}
