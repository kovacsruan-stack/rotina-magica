import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveRegionalConfig,
  isPrivateOrLocalIp,
  extractClientIp,
  getRegionCacheStats
} from './region.ts';

test('isPrivateOrLocalIp detects loopback, local, and private IPv4 ranges', () => {
  assert.equal(isPrivateOrLocalIp('127.0.0.1'), true);
  assert.equal(isPrivateOrLocalIp('::1'), true);
  assert.equal(isPrivateOrLocalIp('10.0.0.5'), true);
  assert.equal(isPrivateOrLocalIp('172.16.1.1'), true);
  assert.equal(isPrivateOrLocalIp('192.168.1.100'), true);
  assert.equal(isPrivateOrLocalIp('localhost'), true);

  // Public IPs
  assert.equal(isPrivateOrLocalIp('177.136.248.1'), false); // Brazil public IP
  assert.equal(isPrivateOrLocalIp('8.8.8.8'), false); // US public IP
});

test('extractClientIp extracts correct IP from headers and request info', () => {
  const reqWithForwarded = {
    headers: { 'x-forwarded-for': '177.136.248.1, 10.0.0.1' },
    socket: {}
  } as any;
  assert.equal(extractClientIp(reqWithForwarded), '177.136.248.1');

  const reqWithRealIp = {
    headers: { 'x-real-ip': '8.8.8.8' },
    socket: {}
  } as any;
  assert.equal(extractClientIp(reqWithRealIp), '8.8.8.8');
});

test('resolveRegionalConfig resolves Brazil (BR) to BRL and pt-BR', async () => {
  const config = await resolveRegionalConfig({ country: 'BR' });
  assert.equal(config.country, 'BR');
  assert.equal(config.commercialRegion, 'BR');
  assert.equal(config.currency, 'BRL');
  assert.equal(config.locale, 'pt-BR');
  assert.equal(config.recommendedLanguage, 'pt-BR');
});

test('resolveRegionalConfig resolves USA (US) to USD and en-US', async () => {
  const config = await resolveRegionalConfig({ country: 'US' });
  assert.equal(config.country, 'US');
  assert.equal(config.commercialRegion, 'US');
  assert.equal(config.currency, 'USD');
  assert.equal(config.locale, 'en-US');
  assert.equal(config.recommendedLanguage, 'en-US');
});

test('resolveRegionalConfig resolves Eurozone (DE, FR, ES) to EUR', async () => {
  const deConfig = await resolveRegionalConfig({ country: 'DE' });
  assert.equal(deConfig.currency, 'EUR');
  assert.equal(deConfig.commercialRegion, 'EU');
  assert.equal(deConfig.recommendedLanguage, 'en-US');

  const ptEuroConfig = await resolveRegionalConfig({ country: 'PT' });
  assert.equal(ptEuroConfig.currency, 'EUR');
  assert.equal(ptEuroConfig.commercialRegion, 'EU');
  assert.equal(ptEuroConfig.recommendedLanguage, 'pt-BR'); // Portuguese speaker in Eurozone
});

test('resolveRegionalConfig applies documented fallback to USD for unconfigured CAD and GBP', async () => {
  // Canada (CAD not configured in commercial pricing catalog)
  const caConfig = await resolveRegionalConfig({ country: 'CA' });
  assert.equal(caConfig.country, 'CA');
  assert.equal(caConfig.currency, 'USD');
  assert.equal(caConfig.commercialRegion, 'GLOBAL');
  assert.equal(caConfig.recommendedLanguage, 'en-US');

  // United Kingdom (GBP not configured in commercial pricing catalog)
  const gbConfig = await resolveRegionalConfig({ country: 'GB' });
  assert.equal(gbConfig.country, 'GB');
  assert.equal(gbConfig.currency, 'USD');
  assert.equal(gbConfig.commercialRegion, 'GLOBAL');
  assert.equal(gbConfig.recommendedLanguage, 'en-US');
});

test('resolveRegionalConfig handles local development and accept-language fallbacks safely', async () => {
  const localPt = await resolveRegionalConfig({
    acceptLanguage: 'pt-BR,pt;q=0.9,en-US;q=0.8'
  });
  assert.equal(localPt.country, 'BR');
  assert.equal(localPt.currency, 'BRL');
  assert.equal(localPt.recommendedLanguage, 'pt-BR');

  const localEn = await resolveRegionalConfig({
    acceptLanguage: 'en-US,en;q=0.9'
  });
  assert.equal(localEn.country, 'US');
  assert.equal(localEn.currency, 'USD');
  assert.equal(localEn.recommendedLanguage, 'en-US');
});

test('region cache stats tracks in-memory cache correctly', () => {
  const stats = getRegionCacheStats();
  assert.equal(typeof stats.size, 'number');
  assert.ok(stats.size >= 0);
});


test('resolveRegionalConfig does not classify Switzerland as Eurozone', () => {
  const config = resolveRegionalConfig({ country: 'CH' });
  assert.equal(config.country, 'CH');
  assert.equal(config.commercialRegion, 'GLOBAL');
  assert.equal(config.currency, 'USD');
  assert.equal(config.recommendedLanguage, 'en-US');
});
