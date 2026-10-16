import crypto from 'node:crypto';

export function sanitizeText(text: string, maxLength = 255): string {
  if (typeof text !== 'string' || !Number.isFinite(maxLength)) return '';
  const safeLength = Math.max(0, Math.min(10_000, Math.floor(maxLength)));
  return text
    .replace(/<[^>]*>/g, '') // remove markup-like tags before persisting user text
    .replace(/[\p{Cc}\p{Cf}]/gu, '') // remove control/format characters, preserve Unicode scripts
    .trim()
    .slice(0, safeLength);
}

export const MAX_PASSWORD_LENGTH = 1024;

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, reason: 'A senha é obrigatória.' };
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return { valid: false, reason: 'A senha deve conter no máximo 1024 caracteres.' };
  }

  if (password.length < 8) {
    return { valid: false, reason: 'A senha deve conter no mínimo 8 caracteres.' };
  }

  const hasNumberOrSymbol = /[\d!@#$%^&*(),.?":{}|<>_\-+~`[\]\\/='";]/.test(password);
  if (!hasNumberOrSymbol) {
    return {
      valid: false,
      reason: 'A senha deve conter pelo menos um número ou símbolo especial.'
    };
  }

  return { valid: true };
}

export function hashSecretSecure(secret: string): string {
  const salt = crypto.randomBytes(16);
  const derivedKey = crypto.scryptSync(secret, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
}

export function verifySecret(secret: string, storedHash: string): boolean {
  // Bound attacker-controlled input before invoking the CPU-intensive scrypt operation.
  if (typeof secret !== 'string' || secret.length === 0 || secret.length > MAX_PASSWORD_LENGTH) return false;
  if (typeof storedHash !== 'string' || !storedHash) return false;

  try {
    if (storedHash.startsWith('scrypt$')) {
      const parts = storedHash.split('$');
      if (parts.length !== 3) return false;
      const [, saltHex, derivedHex] = parts;
      const salt = Buffer.from(saltHex, 'hex');
      const expectedKey = Buffer.from(derivedHex, 'hex');
      const actualKey = crypto.scryptSync(secret, salt, expectedKey.length);
      return crypto.timingSafeEqual(expectedKey, actualKey);
    }

    // Legacy fallback support (ex.: SHA-256 ou hash fixo)
    if (storedHash.startsWith('sha256$')) {
      const parts = storedHash.split('$');
      const [, saltHex, hashHex] = parts;
      const combined = (saltHex || '') + secret;
      const actual = crypto.createHash('sha256').update(combined).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(hashHex, 'hex'), Buffer.from(actual, 'hex'));
    }

    // Legacy fallback: direct SHA-256 hex (64 chars)
    if (/^[a-f0-9]{64}$/i.test(storedHash)) {
      const actual = crypto.createHash('sha256').update(secret).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(storedHash, 'hex'), Buffer.from(actual, 'hex'));
    }

    return false;
  } catch {
    return false;
  }
}

export function needsSecretRehash(hash: string): boolean {
  if (!hash) return true;
  return !hash.startsWith('scrypt$');
}

export function generatePasswordResetToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashResetToken(token);
  return { token, tokenHash };
}

export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function buildRateLimitKeys(clientIp: string, email: string): { compositeKey: string; ipKey: string } {
  // Bound both parts so attacker-controlled identifiers cannot create huge Map keys.
  const normalizedIp = (typeof clientIp === 'string' && clientIp.trim()
    ? clientIp.trim().slice(0, 64)
    : 'unknown');
  const normalizedEmail = (typeof email === 'string' ? email.trim().slice(0, 254) : '').toLowerCase();
  return {
    compositeKey: `ip_acc:${normalizedIp}:${normalizedEmail}`,
    ipKey: `ip:${normalizedIp}`
  };
}

interface AttemptRecord {
  failures: number;
  firstFailureTime: number;
  lockedUntil?: number;
}

export class RateLimiter {
  readonly maxAttempts: number;
  readonly windowMs: number;
  readonly lockoutMs: number;
  readonly maxEntries: number;
  private records = new Map<string, AttemptRecord>();
  private lastPruneAt = 0;

  constructor(
    maxAttempts: number,
    windowMs: number,
    lockoutMs: number,
    maxEntries = 10_000
  ) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.lockoutMs = lockoutMs;
    this.maxEntries = Number.isFinite(maxEntries)
      ? Math.max(1, Math.min(100_000, Math.floor(maxEntries)))
      : 10_000;
  }

  private pruneExpired(now: number, force = false): void {
    // Periodic sweeping avoids an O(n) scan on every authentication attempt.
    if (!force && now - this.lastPruneAt < 30_000) return;
    this.lastPruneAt = now;

    for (const [key, record] of this.records) {
      const expiresAt = Math.max(
        record.firstFailureTime + this.windowMs,
        record.lockedUntil ?? 0
      );
      if (expiresAt <= now) this.records.delete(key);
    }
  }

  private secondsUntilCapacityAvailable(now: number): number {
    let earliestExpiry = Number.POSITIVE_INFINITY;
    for (const record of this.records.values()) {
      earliestExpiry = Math.min(
        earliestExpiry,
        Math.max(record.firstFailureTime + this.windowMs, record.lockedUntil ?? 0)
      );
    }
    return Number.isFinite(earliestExpiry)
      ? Math.max(1, Math.ceil((earliestExpiry - now) / 1000))
      : 1;
  }

  check(key: string): { allowed: boolean; retryAfterSeconds?: number } {
    const now = Date.now();
    this.pruneExpired(now);
    let record = this.records.get(key);

    // Bound memory under attacks that generate arbitrarily many distinct IP/email keys.
    // Unknown keys fail closed if capacity is exhausted; existing lockouts are never evicted.
    if (!record && this.records.size >= this.maxEntries) {
      this.pruneExpired(now, true);
      record = this.records.get(key);
      if (!record && this.records.size >= this.maxEntries) {
        return { allowed: false, retryAfterSeconds: this.secondsUntilCapacityAvailable(now) };
      }
    }

    if (!record) return { allowed: true };

    if (record.lockedUntil && record.lockedUntil > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000) };
    }

    if (now - record.firstFailureTime > this.windowMs) {
      this.records.delete(key);
    }

    return { allowed: true };
  }

  recordFailure(key: string): void {
    const now = Date.now();
    this.pruneExpired(now);
    const record = this.records.get(key);

    if (!record || now - record.firstFailureTime > this.windowMs) {
      if (this.records.size >= this.maxEntries) {
        this.pruneExpired(now, true);
        if (this.records.size >= this.maxEntries) return;
      }
      this.records.set(key, { failures: 1, firstFailureTime: now });
      return;
    }

    record.failures += 1;
    if (record.failures >= this.maxAttempts) {
      record.lockedUntil = now + this.lockoutMs;
    }
  }

  recordSuccess(key: string): void {
    this.records.delete(key);
  }

  clear(): void {
    this.records.clear();
    this.lastPruneAt = 0;
  }
}
