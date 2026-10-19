import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  verifyStripeSignature,
  processStripeWebhookEvent,
  getPriceEnvKey,
  getResolvedPriceId
} from './stripe-billing.ts';

test('Stripe Billing: getPriceEnvKey maps currency and cycle correctly', () => {
  assert.equal(getPriceEnvKey('BRL', 'monthly'), 'STRIPE_PRICE_BRL_MONTHLY_ID');
  assert.equal(getPriceEnvKey('BRL', 'yearly'), 'STRIPE_PRICE_BRL_YEARLY_ID');
  assert.equal(getPriceEnvKey('USD', 'monthly'), 'STRIPE_PRICE_USD_MONTHLY_ID');
  assert.equal(getPriceEnvKey('EUR', 'yearly'), 'STRIPE_PRICE_EUR_YEARLY_ID');
});

test('Stripe Billing: verifyStripeSignature validates HMAC-SHA256 signature correctly', () => {
  const secret = 'whsec_test_secret_for_rotina_magica_123';
  const payload = Buffer.from(JSON.stringify({ id: 'evt_123', type: 'invoice.paid' }), 'utf8');
  const now = Math.floor(Date.now() / 1000);

  const signedPayload = Buffer.concat([Buffer.from(`${now}.`, 'utf8'), payload]);
  const signatureHex = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
  const signatureHeader = `t=${now},v1=${signatureHex}`;

  // Assinatura válida
  const resValid = verifyStripeSignature({
    rawBody: payload,
    signatureHeader,
    webhookSecret: secret
  });
  assert.equal(resValid.valid, true);

  // Assinatura com payload corrompido
  const resCorrupted = verifyStripeSignature({
    rawBody: Buffer.from('corrompido'),
    signatureHeader,
    webhookSecret: secret
  });
  assert.equal(resCorrupted.valid, false);

  // Assinatura expirada (tolerância ultrapassada)
  const expiredTimestamp = now - 400;
  const expiredPayload = Buffer.concat([Buffer.from(`${expiredTimestamp}.`, 'utf8'), payload]);
  const expiredSigHex = crypto.createHmac('sha256', secret).update(expiredPayload).digest('hex');
  const resExpired = verifyStripeSignature({
    rawBody: payload,
    signatureHeader: `t=${expiredTimestamp},v1=${expiredSigHex}`,
    webhookSecret: secret
  });
  assert.equal(resExpired.valid, false);
});

test('Stripe Billing: processStripeWebhookEvent upgrades family on checkout.session.completed', () => {
  const db: any = {
    families: [
      { id: 'fam-test-1', planTier: 'free', stripeSubscriptionStatus: 'inactive' }
    ],
    billingEvents: []
  };

  const event = {
    id: 'evt_checkout_1',
    type: 'checkout.session.completed',
    data: {
      object: {
        mode: 'subscription',
        payment_status: 'paid',
        client_reference_id: 'fam-test-1',
        customer: 'cus_123',
        subscription: 'sub_123'
      }
    }
  };

  const result = processStripeWebhookEvent(event, db);
  assert.equal(result.handled, true);
  assert.equal(result.action, 'plan_upgraded');
  assert.equal(db.families[0].planTier, 'premium');
  assert.equal(db.families[0].stripeSubscriptionStatus, 'active');

  // Idempotência: processar o mesmo evento novamente não deve alterar nada e deve ser ignorado
  const dupResult = processStripeWebhookEvent(event, db);
  assert.equal(dupResult.handled, true);
  assert.equal(dupResult.action, 'ignored');
});

test('Stripe Billing: processStripeWebhookEvent downgrades family on customer.subscription.deleted', () => {
  const db: any = {
    families: [
      { id: 'fam-test-2', planTier: 'premium', stripeSubscriptionStatus: 'active' }
    ],
    billingEvents: []
  };

  const event = {
    id: 'evt_sub_del_1',
    type: 'customer.subscription.deleted',
    data: {
      object: {
        id: 'sub_456',
        metadata: { familyId: 'fam-test-2' }
      }
    }
  };

  const result = processStripeWebhookEvent(event, db);
  assert.equal(result.handled, true);
  assert.equal(result.action, 'plan_downgraded');
  assert.equal(db.families[0].planTier, 'free');
  assert.equal(db.families[0].stripeSubscriptionStatus, 'inactive');
});

test('Stripe Billing: does not grant Premium when Checkout is completed but payment is unpaid', () => {
  const db: any = { families: [{ id: 'fam-unpaid', planTier: 'free', stripeSubscriptionStatus: 'inactive' }], billingEvents: [] };
  const result = processStripeWebhookEvent({ id: 'evt_checkout_unpaid', type: 'checkout.session.completed', data: { object: { mode: 'subscription', payment_status: 'unpaid', client_reference_id: 'fam-unpaid', subscription: 'sub_unpaid' } } }, db);
  assert.equal(result.handled, true); assert.equal(result.action, 'ignored');
  assert.equal(db.families[0].planTier, 'free'); assert.equal(db.families[0].stripeSubscriptionStatus, 'inactive');
  assert.equal(db.billingEvents.length, 1);
});

test('Stripe Billing: does not downgrade a subscription for an unknown status', () => {
  const db: any = { families: [{ id: 'fam-unknown', planTier: 'premium', stripeSubscriptionStatus: 'active' }], billingEvents: [] };
  const result = processStripeWebhookEvent({ id: 'evt_sub_unknown', type: 'customer.subscription.updated', data: { object: { id: 'sub_unknown', status: 'incomplete_expired', metadata: { familyId: 'fam-unknown' } } } }, db);
  assert.equal(result.action, 'ignored'); assert.equal(db.families[0].planTier, 'premium');
  assert.equal(db.families[0].stripeSubscriptionStatus, 'active');
});