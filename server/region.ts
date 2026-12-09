import type { Request, Response } from 'express';
import type { SupportedCurrency } from '../src/domain/types.ts';

export interface RegionalConfig {
  country: string;
  commercialRegion: 'BR' | 'US' | 'EU' | 'GLOBAL';
  currency: SupportedCurrency;
  locale: string;
  recommendedLanguage: 'pt-BR' | 'en-US';
  source: 'ip-lookup' | 'ip-country-header' | 'accept-language' | 'cache' | 'fallback' | 'test-override';
}

const EUROZONE_COUNTRIES = new Set([
  'PT', 'ES', 'FR', 'DE', 'IT', 'NL', 'BE', 'IE', 'AT',
  'GR', 'FI', 'LU', 'EE', 'LV', 'LT', 'SK', 'SI', 'CY', 'MT'
]);

const PORTUGUESE_COUNTRIES = new Set(['BR', 'PT', 'AO', 'MZ', 'CV', 'GW', 'ST', 'TL']);

interface CacheEntry {
  config: RegionalConfig;
  expiresAt: number;
}

const IP_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora de cache por IP
const MAX_CACHE_ENTRIES = 5000;

export function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/, '').trim();
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return true;
  if (clean.startsWith('10.')) return true;
  if (clean.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(clean)) return true;
  if (clean.startsWith('fc00:') || clean.startsWith('fe80:')) return true;
  return false;
}

export function extractClientIp(req: Request): string {
  // Test query parameter for diagnostics / automated tests
  if (process.env.NODE_ENV !== 'production' && req.query?.test_ip && typeof req.query.test_ip === 'string') {
    return req.query.test_ip.trim();
  }

  // Cloudflare Connecting IP (quando atrás de proxy Cloudflare oficial)
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim();
  }

  // X-Forwarded-For (somente o primeiro hop não-privado)
  const xForwarded = req.headers['x-forwarded-for'];
  if (typeof xForwarded === 'string') {
    const parts = xForwarded.split(',').map((p) => p.trim());
    for (const part of parts) {
      if (part && !isPrivateOrLocalIp(part)) {
        return part;
      }
    }
    if (parts[0]) return parts[0];
  }

  // X-Real-IP
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }

  return req.ip || req.socket.remoteAddress || '127.0.0.1';
}

export function resolveRegionalConfig(params: {
  country?: string | null;
  acceptLanguage?: string | null;
  source?: RegionalConfig['source'];
}): RegionalConfig {
  const rawCountry = (params.country || '').trim().toUpperCase();
  const acceptLang = (params.acceptLanguage || '').toLowerCase();
  const baseSource = params.source || (rawCountry ? 'ip-country-header' : 'accept-language');

  // 1. Brasil
  if (rawCountry === 'BR') {
    return {
      country: 'BR',
      commercialRegion: 'BR',
      currency: 'BRL',
      locale: 'pt-BR',
      recommendedLanguage: 'pt-BR',
      source: baseSource
    };
  }

  // 2. Estados Unidos
  if (rawCountry === 'US') {
    return {
      country: 'US',
      commercialRegion: 'US',
      currency: 'USD',
      locale: 'en-US',
      recommendedLanguage: 'en-US',
      source: baseSource
    };
  }

  // 3. Canadá (CAD não configurado comercialmente -> fallback para USD comercial)
  if (rawCountry === 'CA') {
    return {
      country: 'CA',
      commercialRegion: 'GLOBAL',
      currency: 'USD',
      locale: 'en-CA',
      recommendedLanguage: 'en-US',
      source: baseSource
    };
  }

  // 4. Reino Unido (GBP não configurado comercialmente -> fallback para USD comercial)
  if (rawCountry === 'GB') {
    return {
      country: 'GB',
      commercialRegion: 'GLOBAL',
      currency: 'USD',
      locale: 'en-GB',
      recommendedLanguage: 'en-US',
      source: baseSource
    };
  }

  // 5. Zona do Euro
  if (EUROZONE_COUNTRIES.has(rawCountry)) {
    const isPt = rawCountry === 'PT';
    return {
      country: rawCountry,
      commercialRegion: 'EU',
      currency: 'EUR',
      locale: isPt ? 'pt-PT' : 'de-DE',
      recommendedLanguage: isPt ? 'pt-BR' : 'en-US',
      source: baseSource
    };
  }

  // 6. Outros países conhecidos
  if (rawCountry && rawCountry.length === 2) {
    const isLusophone = PORTUGUESE_COUNTRIES.has(rawCountry);
    return {
      country: rawCountry,
      commercialRegion: 'GLOBAL',
      currency: 'USD',
      locale: isLusophone ? 'pt' : 'en-US',
      recommendedLanguage: isLusophone ? 'pt-BR' : 'en-US',
      source: baseSource
    };
  }

  // 7. Fallback baseado no cabeçalho Accept-Language
  if (acceptLang.startsWith('pt') || acceptLang.includes('pt-br')) {
    return {
      country: 'BR',
      commercialRegion: 'BR',
      currency: 'BRL',
      locale: 'pt-BR',
      recommendedLanguage: 'pt-BR',
      source: 'accept-language'
    };
  }

  // 8. Fallback global padrão
  return {
    country: 'US',
    commercialRegion: 'GLOBAL',
    currency: 'USD',
    locale: 'en-US',
    recommendedLanguage: 'en-US',
    source: 'fallback'
  };
}

export async function lookupIpCountry(ip: string): Promise<string | null> {
  if (isPrivateOrLocalIp(ip)) {
    return null;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 1800);

  try {
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,countryCode`, {
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { status?: string; countryCode?: string } | null;
    if (data && data.status === 'success' && data.countryCode && data.countryCode.length === 2) {
      return data.countryCode.toUpperCase();
    }
    return null;
  } catch {
    return null;
  }
}

export async function handleGetRegion(req: Request, res: Response): Promise<void> {
  try {
    // A. Verificação de override para testes ou simulações manuais (?test_country=US ou header x-test-country)
    const testCountry = (
      (req.query?.test_country as string) ||
      (req.headers['x-test-country'] as string) ||
      ''
    ).trim().toUpperCase();

    if (process.env.NODE_ENV !== 'production' && testCountry && testCountry.length === 2) {
      const config = resolveRegionalConfig({
        country: testCountry,
        acceptLanguage: req.headers['accept-language'],
        source: 'test-override'
      });
      res.json(config);
      return;
    }

    // B. Verificação de cabeçalhos de CDN confiáveis (ex: Cloudflare cf-ipcountry)
    const cfCountry = ((req.headers['cf-ipcountry'] as string) || '').trim().toUpperCase();
    if (cfCountry && cfCountry.length === 2 && cfCountry !== 'XX' && cfCountry !== 'T1') {
      const config = resolveRegionalConfig({
        country: cfCountry,
        acceptLanguage: req.headers['accept-language'],
        source: 'ip-country-header'
      });
      res.json(config);
      return;
    }

    // C. Extração segura de IP
    const clientIp = extractClientIp(req);

    // D. Verificação de cache por IP
    const cached = IP_CACHE.get(clientIp);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      res.json({ ...cached.config, source: 'cache' });
      return;
    }

    // E. Consulta de geolocalização com timeout
    const detectedCountry = await lookupIpCountry(clientIp);

    const config = resolveRegionalConfig({
      country: detectedCountry,
      acceptLanguage: req.headers['accept-language'],
      source: detectedCountry ? 'ip-lookup' : undefined
    });

    // F. Armazena no cache se não for IP local
    if (!isPrivateOrLocalIp(clientIp)) {
      if (IP_CACHE.size >= MAX_CACHE_ENTRIES) {
        const firstKey = IP_CACHE.keys().next().value;
        if (firstKey) IP_CACHE.delete(firstKey);
      }
      IP_CACHE.set(clientIp, { config, expiresAt: now + CACHE_TTL_MS });
    }

    res.json(config);
  } catch (err) {
    // Fallback à prova de falhas: nunca interrompe o carregamento
    const fallback = resolveRegionalConfig({
      acceptLanguage: req.headers['accept-language'],
      source: 'fallback'
    });
    res.json(fallback);
  }
}

export function getRegionCacheStats(): { size: number; maxEntries: number } {
  return {
    size: IP_CACHE.size,
    maxEntries: MAX_CACHE_ENTRIES
  };
}
