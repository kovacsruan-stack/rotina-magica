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

/** Accept country codes only from common hosting-proxy headers, never from query/body input. */
export function getCountryFromRequestHeaders(headers: Record<string, string | string[] | undefined>): string {
  const candidate = headers['x-vercel-ip-country'] ??
    headers['cf-ipcountry'] ??
    headers['x-country-code'];
  const value = Array.isArray(candidate) ? candidate[0] : candidate;
  if (typeof value !== 'string' || value.trim().toUpperCase() === 'XX') return 'BR';
  return normalizeCountryCode(value);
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
  const currency = getRegionalPricing(countryValue).currency;
  const region = currency === 'BRL' ? 'BR' : currency;
  const regionalKey = `STRIPE_PRICE_${region}_${cycle === 'yearly' ? 'YEARLY' : 'MONTHLY'}_ID`;
  const configured = env[regionalKey]?.trim();
  if (configured?.startsWith('price_')) return configured;
  if (currency === 'BRL') {
    const legacyKey = cycle === 'yearly' ? 'STRIPE_PRICE_YEARLY_ID' : 'STRIPE_PRICE_MONTHLY_ID';
    const legacy = env[legacyKey]?.trim();
    if (legacy?.startsWith('price_')) return legacy;
  }
  return undefined;
}
