import type { SupportedCurrency } from './types.ts';

export interface GeoCountryHeaders {
  'cf-ipcountry'?: string | string[];
  'x-vercel-ip-country'?: string | string[];
}

/**
 * Read country metadata only when the deployment explicitly opts in and
 * the app sits behind a configured trusted proxy. The proxy/CDN must overwrite
 * client-supplied country headers and prevent direct origin bypass.
 */
export function getTrustedCountry(
  headers: GeoCountryHeaders,
  enabled: boolean,
  trustedProxyHops: number
): string | undefined {
  if (!enabled || !Number.isInteger(trustedProxyHops) || trustedProxyHops < 1) {
    return undefined;
  }

  const rawCountry = typeof headers['cf-ipcountry'] === 'string'
    ? headers['cf-ipcountry']
    : typeof headers['x-vercel-ip-country'] === 'string'
      ? headers['x-vercel-ip-country']
      : '';
  const country = rawCountry.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(country) ? country : undefined;
}

const EURO_CURRENCY_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR',
  'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI',
  'ES', 'ME', 'XK', 'AD', 'MC', 'SM', 'VA'
]);

export function currencyForCountry(country?: string): SupportedCurrency {
  if (!country || country.trim().toUpperCase() === 'BR') return 'BRL';
  return EURO_CURRENCY_COUNTRIES.has(country.trim().toUpperCase()) ? 'EUR' : 'USD';
}


export type SupportedLanguage = 'pt-BR' | 'en-US';

/** Regional default for users who have not explicitly selected a language. */
export function languageForCountry(country?: string): SupportedLanguage | undefined {
  if (!country) return undefined;
  const normalizedCountry = country.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalizedCountry)) return undefined;
  return normalizedCountry === 'BR' || normalizedCountry === 'PT' ? 'pt-BR' : 'en-US';
}
