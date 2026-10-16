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
  resolveStripeWebhookFamily,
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

test('Stripe return URL validation rejects malformed origins and unsafe URL components', () => {
  const appUrl = 'https://app.example.com';
  const production = 'production';

  assert.equal(isSafeStripeReturnUrl('https://app.example.com/path?ok=1', appUrl, production), true);
  assert.equal(isSafeStripeReturnUrl('https://app.example.com.evil.test/path', appUrl, production), false);
  assert.equal(isSafeStripeReturnUrl('https://app.example.com:444/path', appUrl, production), false);
  assert.equal(isSafeStripeReturnUrl('https://app.example.com/path#fragment', appUrl, production), false);
  assert.equal(isSafeStripeReturnUrl('https://user@app.example.com/path', appUrl, production), false);
  assert.equal(isSafeStripeReturnUrl('data:text/html,hello', appUrl, production), false);
  assert.equal(isSafeStripeReturnUrl('https://app.example.com/path', 'https://app.example.com/?unexpected=1', production), false);
  assert.equal(isSafeStripeReturnUrl('http://127.0.0.1:3000/path', 'http://127.0.0.1:3000', production), false);
});

test('Stripe checkout idempotency key rejects invalid inputs before composing a key', () => {
  assert.throws(() => buildStripeCheckoutIdempotencyKey('', 'monthly', 'checkout-attempt-00000001'));
  assert.throws(() => buildStripeCheckoutIdempotencyKey('family-1', 'weekly' as any, 'checkout-attempt-00000001'));
  assert.throws(() => buildStripeCheckoutIdempotencyKey('family-1', 'monthly', 'too-short'));
  assert.throws(() => buildStripeCheckoutIdempotencyKey('family-1', 'yearly', 'invalid key with spaces'));
});

test('Stripe webhook ordering rejects absent, non-finite, and invalid timestamps', () => {
  assert.equal(shouldApplyStripeEvent(undefined, 100), false);
  assert.equal(shouldApplyStripeEvent(100, undefined), false);
  assert.equal(shouldApplyStripeEvent(Infinity, 101), false);
  assert.equal(shouldApplyStripeEvent(100, Infinity), false);
  assert.equal(shouldApplyStripeEvent(100, 0), false);
  assert.equal(shouldApplyStripeEvent(100, -1), false);
});

test('Stripe redirects reject non-standard HTTPS ports', () => {
  assert.equal(isSafeStripeCheckoutUrl('https://checkout.stripe.com:444/c/pay/cs_test_example'), false);
  assert.equal(isSafeStripeCheckoutUrl('https://checkout.stripe.com:443/c/pay/cs_test_example'), true);
  assert.equal(isSafeStripePortalUrl('https://billing.stripe.com:8443/p/session/test_session'), false);
  assert.equal(isSafeStripePortalUrl('https://billing.stripe.com:443/p/session/test_session'), true);
});

test('Stripe webhook family resolution requires customer and metadata to agree', () => {
  const families = [
    { id: 'family-a', stripeCustomerId: 'cus_a' },
    { id: 'family-b', stripeCustomerId: 'cus_b' }
  ];
  assert.equal(resolveStripeWebhookFamily(families, 'family-a', 'cus_a')?.id, 'family-a');
  assert.equal(resolveStripeWebhookFamily(families, 'family-a', 'cus_b'), undefined);
  assert.equal(resolveStripeWebhookFamily(families, 'family-unknown', 'cus_a'), undefined);
  assert.equal(resolveStripeWebhookFamily(families, undefined, 'cus_b')?.id, 'family-b');
  assert.equal(resolveStripeWebhookFamily(families, 'family-a', undefined)?.id, 'family-a');
  assert.equal(resolveStripeWebhookFamily(families, undefined, undefined), undefined);
  assert.equal(resolveStripeWebhookFamily(families, 'family-a', '' )?.id, 'family-a');
});
