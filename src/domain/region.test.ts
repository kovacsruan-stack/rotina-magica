import test from 'node:test';
import assert from 'node:assert/strict';
import { currencyForCountry, getTrustedCountry, languageForCountry } from './region.ts';

test('geo headers are ignored unless both proxy trust and explicit opt-in are enabled', () => {
  const headers = { 'cf-ipcountry': 'US' };
  assert.equal(getTrustedCountry(headers, false, 1), undefined);
  assert.equal(getTrustedCountry(headers, true, 0), undefined);
  assert.equal(getTrustedCountry(headers, true, -1), undefined);
  assert.equal(getTrustedCountry(headers, true, 1), 'US');
});

test('geo header parsing rejects arrays and malformed or unknown-shaped country values', () => {
  assert.equal(getTrustedCountry({ 'cf-ipcountry': ['US'] }, true, 1), undefined);
  assert.equal(getTrustedCountry({ 'cf-ipcountry': 'USA' }, true, 1), undefined);
  assert.equal(getTrustedCountry({ 'cf-ipcountry': '<script>' }, true, 1), undefined);
  assert.equal(getTrustedCountry({ 'x-vercel-ip-country': 'de' }, true, 1), 'DE');
});

test('currency selection uses BRL fallback, EUR country set, and USD for other foreign countries', () => {
  assert.equal(currencyForCountry(undefined), 'BRL');
  assert.equal(currencyForCountry('BR'), 'BRL');
  assert.equal(currencyForCountry('PT'), 'EUR');
  assert.equal(currencyForCountry('bg'), 'EUR');
  assert.equal(currencyForCountry('AD'), 'EUR');
  assert.equal(currencyForCountry('MC'), 'EUR');
  assert.equal(currencyForCountry('SM'), 'EUR');
  assert.equal(currencyForCountry('VA'), 'EUR');
  assert.equal(currencyForCountry('US'), 'USD');
  assert.equal(currencyForCountry('CA'), 'USD');
});


test('regional language defaults use Portuguese for Brazil/Portugal and English elsewhere', () => {
  assert.equal(languageForCountry('BR'), 'pt-BR');
  assert.equal(languageForCountry('pt'), 'pt-BR');
  assert.equal(languageForCountry('US'), 'en-US');
  assert.equal(languageForCountry('CA'), 'en-US');
  assert.equal(languageForCountry(' us '), 'en-US');
  assert.equal(languageForCountry(undefined), undefined);
  assert.equal(languageForCountry('Brazil'), undefined);
});
