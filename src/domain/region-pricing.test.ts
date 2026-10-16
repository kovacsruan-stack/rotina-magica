import test from 'node:test';
import assert from 'node:assert/strict';
import { getCountryFromRequestHeaders, getRegionalPricing, normalizeCountryCode } from './region-pricing.ts';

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
});

test('country codes are normalized and invalid values safely fall back to Brazil', () => {
  assert.equal(normalizeCountryCode(' ca '), 'CA');
  assert.equal(normalizeCountryCode('USA'), 'BR');
  assert.equal(normalizeCountryCode('1!'), 'BR');
});
