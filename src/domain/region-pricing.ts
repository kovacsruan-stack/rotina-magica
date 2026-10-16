export type RegionalCurrency = 'BRL' | 'EUR' | 'USD';

export interface RegionalPricing {
  currency: RegionalCurrency;
  monthly: number;
  yearly: number;
}

const EUROPEAN_COUNTRIES = new Set([
  'AL', 'AD', 'AT', 'BA', 'BE', 'BG', 'BY', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR',
  'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MC', 'MD', 'ME', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SE', 'SI', 'SK', 'SM', 'UA', 'VA'
]);
const USD_COUNTRIES = new Set(['US', 'CA']);

export function normalizeCountryCode(value: unknown): string {
  if (typeof value !== 'string') return 'BR';
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(normalized) ? normalized : 'BR';
}

export function getRegionalPricing(countryValue: unknown): RegionalPricing {
  const country = normalizeCountryCode(countryValue);
  if (USD_COUNTRIES.has(country)) return { currency: 'USD', monthly: 4.99, yearly: 39.99 };
  if (EUROPEAN_COUNTRIES.has(country)) return { currency: 'EUR', monthly: 4.99, yearly: 39.99 };
  return { currency: 'BRL', monthly: 14.90, yearly: 119.90 };
}

/** Return a country only when a recognized hosting proxy supplied it. */
export function getTrustedCountryFromRequestHeaders(
  headers: Record<string, string | string[] | undefined>
): string | null {
  // Do not trust generic headers such as X-Country-Code: clients can set them.
  // Validate each trusted provider header independently so one malformed value
  // cannot mask a valid value supplied by the other configured proxy.
  for (const candidate of [headers['x-vercel-ip-country'], headers['cf-ipcountry']]) {
    const values = Array.isArray(candidate) ? candidate : [candidate];
    for (const value of values) {
      if (typeof value !== 'string') continue;
      const normalized = value.trim().toUpperCase();
      if (normalized !== 'XX' && /^[A-Z]{2}$/.test(normalized)) return normalized;
    }
  }
  return null;
}

/** Safe server-side fallback when no recognized proxy country header exists. */
export function getCountryFromRequestHeaders(headers: Record<string, string | string[] | undefined>): string {
  return getTrustedCountryFromRequestHeaders(headers) ?? 'BR';
}

export type RegionalBillingCycle = 'monthly' | 'yearly';
export type RegionalPriceEnvironment = Record<string, string | undefined>;

/**
 * Resolve the server-side Stripe Price ID for the detected region.
 * Never accepts a client-supplied Price ID. Brazil keeps compatibility with
 * the original env vars while the regional catalog is being configured.
 */
export function getRegionalStripePriceId(
  countryValue: unknown,
  cycle: RegionalBillingCycle,
  env: RegionalPriceEnvironment
): string | undefined {
  // TypeScript types do not protect this boundary at runtime. Reject an
  // unexpected cycle instead of silently resolving it to the monthly price.
  if (cycle !== 'monthly' && cycle !== 'yearly') return undefined;

  const currency = getRegionalPricing(countryValue).currency;
  const region = currency === 'BRL' ? 'BR' : currency;
  const regionalKey = `STRIPE_PRICE_${region}_${cycle === 'yearly' ? 'YEARLY' : 'MONTHLY'}_ID`;
  const configured = env[regionalKey]?.trim();
  if (configured && /^price_[A-Za-z0-9]+$/.test(configured)) return configured;
  if (currency === 'BRL') {
    const legacyKey = cycle === 'yearly' ? 'STRIPE_PRICE_YEARLY_ID' : 'STRIPE_PRICE_MONTHLY_ID';
    const legacy = env[legacyKey]?.trim();
    if (legacy && /^price_[A-Za-z0-9]+$/.test(legacy)) return legacy;
  }
  return undefined;
}
