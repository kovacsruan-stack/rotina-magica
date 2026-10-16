import test from 'node:test';
import assert from 'node:assert/strict';
import { getCountryFromRequestHeaders, getTrustedCountryFromRequestHeaders, getRegionalPricing, getRegionalStripePriceId, normalizeCountryCode } from './region-pricing.ts';

test('regional pricing selects BRL for Brazil and unknown locations', () => {
  assert.deepEqual(getRegionalPricing('BR'), { currency: 'BRL', monthly: 14.90, yearly: 119.90 });
  assert.deepEqual(getRegionalPricing('XX'), { currency: 'BRL', monthly: 14.90, yearly: 119.90 });
  assert.deepEqual(getRegionalPricing(undefined), { currency: 'BRL', monthly: 14.90, yearly: 119.90 });
});

test('regional pricing selects EUR for supported euro-area countries', () => {
  assert.deepEqual(getRegionalPricing('PT'), { currency: 'EUR', monthly: 4.99, yearly: 39.99 });
  assert.deepEqual(getRegionalPricing('DE'), { currency: 'EUR', monthly: 4.99, yearly: 39.99 });
});

test('regional pricing selects USD for the United States and Canada', () => {
  assert.deepEqual(getRegionalPricing('US'), { currency: 'USD', monthly: 4.99, yearly: 39.99 });
  assert.deepEqual(getRegionalPricing('CA'), { currency: 'USD', monthly: 4.99, yearly: 39.99 });
});

test('country header selection only uses trusted hosting country headers', () => {
  assert.equal(getCountryFromRequestHeaders({ 'cf-ipcountry': 'PT' }), 'PT');
  assert.equal(getCountryFromRequestHeaders({ 'x-vercel-ip-country': 'US', 'cf-ipcountry': 'BR' }), 'US');
  assert.equal(getCountryFromRequestHeaders({ 'cf-ipcountry': 'XX' }), 'BR');
  assert.equal(getCountryFromRequestHeaders({}), 'BR');
  assert.equal(getTrustedCountryFromRequestHeaders({}), null);
  assert.equal(getTrustedCountryFromRequestHeaders({ 'x-country-code': 'US' }), null);
  assert.equal(getTrustedCountryFromRequestHeaders({ 'cf-ipcountry': 'PT' }), 'PT');
  assert.equal(getTrustedCountryFromRequestHeaders({ 'cf-ipcountry': 'not-a-country' }), null);
});

test('country codes are normalized and invalid values safely fall back to Brazil', () => {
  assert.equal(normalizeCountryCode(' ca '), 'CA');
  assert.equal(normalizeCountryCode('USA'), 'BR');
  assert.equal(normalizeCountryCode('1!'), 'BR');
});

test('Stripe price IDs are selected server-side by region and billing cycle', () => {
  const env = {
    STRIPE_PRICE_MONTHLY_ID: 'price_legacy_br_month',
    STRIPE_PRICE_YEARLY_ID: 'price_legacy_br_year',
    STRIPE_PRICE_EUR_MONTHLY_ID: 'price_eur_month',
    STRIPE_PRICE_EUR_YEARLY_ID: 'price_eur_year',
    STRIPE_PRICE_USD_MONTHLY_ID: 'price_usd_month',
    STRIPE_PRICE_USD_YEARLY_ID: 'price_usd_year'
  };
  assert.equal(getRegionalStripePriceId('BR', 'monthly', env), 'price_legacy_br_month');
  assert.equal(getRegionalStripePriceId('BR', 'yearly', env), 'price_legacy_br_year');
  assert.equal(getRegionalStripePriceId('PT', 'monthly', env), 'price_eur_month');
  assert.equal(getRegionalStripePriceId('DE', 'yearly', env), 'price_eur_year');
  assert.equal(getRegionalStripePriceId('US', 'monthly', env), 'price_usd_month');
  assert.equal(getRegionalStripePriceId('CA', 'yearly', env), 'price_usd_year');
  assert.equal(getRegionalStripePriceId('PT', 'monthly', {}), undefined);
  assert.equal(getRegionalStripePriceId('PT', 'monthly', { STRIPE_PRICE_EUR_MONTHLY_ID: 'price_' }), undefined);
  assert.equal(getRegionalStripePriceId('BR', 'monthly', { STRIPE_PRICE_MONTHLY_ID: 'not-a-price' }), undefined);
});


test('explicit Brazil Price IDs take precedence over legacy IDs', () => {
  const env = {
    STRIPE_PRICE_BR_MONTHLY_ID: 'price_br_new_month',
    STRIPE_PRICE_MONTHLY_ID: 'price_br_legacy_month',
    STRIPE_PRICE_BR_YEARLY_ID: 'price_br_new_year',
    STRIPE_PRICE_YEARLY_ID: 'price_br_legacy_year'
  };
  assert.equal(getRegionalStripePriceId('BR', 'monthly', env), 'price_br_new_month');
  assert.equal(getRegionalStripePriceId('BR', 'yearly', env), 'price_br_new_year');
});

test('regional Stripe resolver rejects malformed IDs and never crosses currencies', () => {
  assert.equal(getRegionalStripePriceId('PT', 'monthly', {
    STRIPE_PRICE_EUR_MONTHLY_ID: 'sk_test_not_a_price_id',
    STRIPE_PRICE_MONTHLY_ID: 'price_brl_month'
  }), undefined);
  assert.equal(getRegionalStripePriceId('US', 'yearly', {
    STRIPE_PRICE_EUR_YEARLY_ID: 'price_eur_year',
    STRIPE_PRICE_MONTHLY_ID: 'price_brl_month'
  }), undefined);
});

test('country header parser ignores invalid values', () => {
  assert.equal(getCountryFromRequestHeaders({ 'cf-ipcountry': 'USA' }), 'BR');
  assert.equal(getCountryFromRequestHeaders({ 'cf-ipcountry': '1!' }), 'BR');
  assert.equal(getCountryFromRequestHeaders({ 'cf-ipcountry': ['PT', 'US'] }), 'PT');
});
