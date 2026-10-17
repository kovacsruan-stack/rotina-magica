import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PREMIUM_PAST_DUE_GRACE_PERIOD_MS,
  checkFamilyDeletionBillingState,
  getCheckoutSubscriptionBlockReason,
  isStripeSubscriptionTerminalStatus,
  isStripeEventStale,
  resolveStripeSubscriptionFamilyId,
  reconcilePastDueEntitlement
} from './billing.ts';

const now = Date.parse('2026-10-16T12:00:00.000Z');

test('a valid overdue timestamp preserves Premium before the seven-day grace expires', () => {
  const result = reconcilePastDueEntitlement({
    planTier: 'premium',
    stripePastDueSince: new Date(now - PREMIUM_PAST_DUE_GRACE_PERIOD_MS + 1).toISOString()
  }, now);

  assert.equal(result.planTier, 'premium');
  assert.equal(result.changed, false);
});

test('Premium access is downgraded exactly when the seven-day grace period expires', () => {
  const result = reconcilePastDueEntitlement({
    planTier: 'premium',
    stripePastDueSince: new Date(now - PREMIUM_PAST_DUE_GRACE_PERIOD_MS).toISOString()
  }, now);

  assert.equal(result.planTier, 'free');
  assert.equal(result.changed, true);
});

test('legacy overdue records get one recorded grace timestamp instead of being downgraded immediately', () => {
  const result = reconcilePastDueEntitlement({ planTier: 'premium' }, now);

  assert.equal(result.planTier, 'premium');
  assert.equal(result.stripePastDueSince, new Date(now).toISOString());
  assert.equal(result.changed, true);
});

test('already downgraded overdue families stay on Free after the grace period', () => {
  const result = reconcilePastDueEntitlement({
    planTier: 'free',
    stripePastDueSince: new Date(now - PREMIUM_PAST_DUE_GRACE_PERIOD_MS * 2).toISOString()
  }, now);

  assert.equal(result.planTier, 'free');
  assert.equal(result.changed, false);
});


test('older Stripe events are ignored while the latest or same-second event remains eligible', () => {
  assert.equal(isStripeEventStale(1_800_000_002, 1_800_000_001), true);
  assert.equal(isStripeEventStale(1_800_000_002, 1_800_000_002), false);
  assert.equal(isStripeEventStale(undefined, 1_800_000_002), false);
  assert.equal(isStripeEventStale(1_800_000_002, undefined), false);
});


test('known Stripe subscription ownership takes precedence over event metadata', () => {
  assert.equal(resolveStripeSubscriptionFamilyId('family-known', 'family-from-metadata'), 'family-known');
  assert.equal(resolveStripeSubscriptionFamilyId(undefined, 'family-from-metadata'), 'family-from-metadata');
  assert.equal(resolveStripeSubscriptionFamilyId(undefined, undefined), undefined);
});


test('checkout blocks duplicate subscriptions while a Stripe subscription ID remains attached', () => {
  assert.equal(getCheckoutSubscriptionBlockReason('active', 'sub_123'), 'active');
  assert.equal(getCheckoutSubscriptionBlockReason('active', undefined), 'active');
  assert.equal(getCheckoutSubscriptionBlockReason('past_due', 'sub_123'), 'past_due');
  assert.equal(getCheckoutSubscriptionBlockReason('past_due', undefined), 'past_due');
  assert.equal(getCheckoutSubscriptionBlockReason('inactive', 'sub_pending'), 'pending');
  assert.equal(getCheckoutSubscriptionBlockReason('inactive', undefined), undefined);
  assert.equal(getCheckoutSubscriptionBlockReason(undefined, '  '), undefined);
});

test('Stripe terminal subscription statuses are normalized before account deletion', () => {
  assert.equal(isStripeSubscriptionTerminalStatus('canceled'), true);
  assert.equal(isStripeSubscriptionTerminalStatus('CANCELED'), true);
  assert.equal(isStripeSubscriptionTerminalStatus('incomplete_expired'), true);
  assert.equal(isStripeSubscriptionTerminalStatus('active'), false);
  assert.equal(isStripeSubscriptionTerminalStatus('inactive'), false);
  assert.equal(isStripeSubscriptionTerminalStatus('incomplete'), false);
  assert.equal(isStripeSubscriptionTerminalStatus(undefined), false);
});

test('family deletion billing guard requires a known subscription for active billing', () => {
  assert.deepEqual(checkFamilyDeletionBillingState('active', undefined), {
    allowed: false,
    reason: 'Não foi possível identificar a assinatura vinculada a esta conta.'
  });
  assert.equal(checkFamilyDeletionBillingState('past_due', '').allowed, false);
  assert.deepEqual(checkFamilyDeletionBillingState('active', 'sub_123'), {
    allowed: true,
    requiresCancellation: true
  });
  assert.deepEqual(checkFamilyDeletionBillingState('inactive', undefined), {
    allowed: true,
    requiresCancellation: false
  });
  assert.deepEqual(checkFamilyDeletionBillingState('inactive', 'sub_pending'), {
    allowed: true,
    requiresCancellation: true
  });
  assert.deepEqual(checkFamilyDeletionBillingState('canceled', 'sub_old'), {
    allowed: true,
    requiresCancellation: false
  });
});
