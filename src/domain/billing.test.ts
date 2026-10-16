import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStripeCheckoutIdempotencyKey,
  isBillingCycle,
  isSafeStripeCheckoutUrl,
  isSafeStripePortalUrl,
  isSafeStripeReturnUrl,
  isStripeTestSecret,
  isValidStripeIdempotencyKey,
  shouldApplyStripeEvent
} from './billing.ts';

test('billing cycle and Stripe credentials are restricted to supported sandbox inputs', () => {
  assert.equal(isBillingCycle('monthly'), true);
  assert.equal(isBillingCycle('yearly'), true);
  assert.equal(isBillingCycle('weekly'), false);
  assert.equal(isStripeTestSecret('sk_test_example'), true);
  assert.equal(isStripeTestSecret('rk_test_example'), true);
  assert.equal(isStripeTestSecret('sk_live_example'), false);
  assert.equal(isStripeTestSecret(''), false);
});

test('checkout idempotency keys are validated and namespaced by family and cycle', () => {
  const key = 'checkout-attempt-00000001';
  assert.equal(isValidStripeIdempotencyKey(key), true);
  assert.equal(isValidStripeIdempotencyKey('short'), false);
  assert.equal(isValidStripeIdempotencyKey('contains spaces 123'), false);
  assert.equal(
    buildStripeCheckoutIdempotencyKey('fam-123', 'monthly', key),
    'rotina-magica-checkout-fam-123-monthly-checkout-attempt-00000001'
  );
  assert.notEqual(
    buildStripeCheckoutIdempotencyKey('fam-123', 'monthly', key),
    buildStripeCheckoutIdempotencyKey('fam-123', 'yearly', key)
  );
});

test('Stripe return URLs stay on the configured app origin and production uses HTTPS', () => {
  assert.equal(isSafeStripeReturnUrl('https://app.example.com/billing/success?session_id={CHECKOUT_SESSION_ID}', 'https://app.example.com', 'production'), true);
  assert.equal(isSafeStripeReturnUrl('https://evil.example/billing/success', 'https://app.example.com', 'production'), false);
  assert.equal(isSafeStripeReturnUrl('https://user:pass@app.example.com/billing/success', 'https://app.example.com', 'production'), false);
  assert.equal(isSafeStripeReturnUrl('http://app.example.com/billing/success', 'http://app.example.com', 'production'), false);
  assert.equal(isSafeStripeReturnUrl('http://localhost:3000/billing/success', 'http://localhost:3000', 'development'), true);
  assert.equal(isSafeStripeReturnUrl('javascript:alert(1)', 'https://app.example.com', 'production'), false);
});

test('Stripe webhook event ordering ignores stale events while allowing newer and repeated timestamps', () => {
  assert.equal(shouldApplyStripeEvent(100, 99), false);
  assert.equal(shouldApplyStripeEvent(100, 100), true);
  assert.equal(shouldApplyStripeEvent(100, 101), true);
  assert.equal(shouldApplyStripeEvent(0, 1), true);
  assert.equal(shouldApplyStripeEvent(100, Number.NaN), false);
  assert.equal(shouldApplyStripeEvent(100, '101'), false);
});

test('Checkout redirects accept only the Stripe-hosted HTTPS checkout domain', () => {
  assert.equal(isSafeStripeCheckoutUrl('https://checkout.stripe.com/c/pay/cs_test_example'), true);
  assert.equal(isSafeStripeCheckoutUrl('http://checkout.stripe.com/c/pay/cs_test_example'), false);
  assert.equal(isSafeStripeCheckoutUrl('https://evil.example/checkout'), false);
  assert.equal(isSafeStripeCheckoutUrl('https://user:pass@checkout.stripe.com/c/pay/cs_test_example'), false);
  assert.equal(isSafeStripeCheckoutUrl('not-a-url'), false);
});

test('Customer Portal redirects accept only Stripe billing HTTPS host', () => {
  assert.equal(isSafeStripePortalUrl('https://billing.stripe.com/p/session/test_session'), true);
  assert.equal(isSafeStripePortalUrl('http://billing.stripe.com/p/session/test_session'), false);
  assert.equal(isSafeStripePortalUrl('https://checkout.stripe.com/c/pay/cs_test_example'), false);
  assert.equal(isSafeStripePortalUrl('https://evil.example/billing'), false);
});
