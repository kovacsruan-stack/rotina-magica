import crypto from 'node:crypto';

export function sanitizeText(text: string, maxLength = 255): string {
  if (typeof text !== 'string') return '';
  const sanitized = text
    .replace(/<[^>]*>/g, '') // remove HTML tags
    .replace(/[^\w\s\u00C0-\u00FF.,!?;:()@#\-+_\/'"]/g, '') // preserve letters, accents, numbers, punctuation, quotes
    .trim();
  return sanitized.slice(0, maxLength);
}

export function validateEmail(email: string): { valid: boolean; normalized: string; reason?: string } {
  if (!email || typeof email !== 'string') {
    return { valid: false, normalized: '', reason: 'Informe um endereço de e-mail válido.' };
  }
  const normalized = email.trim().toLowerCase();
  if (normalized.length < 5 || normalized.length > 254) {
    return { valid: false, normalized, reason: 'Informe um endereço de e-mail válido.' };
  }
  const emailRegex = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
  if (!emailRegex.test(normalized)) {
    return { valid: false, normalized, reason: 'Informe um endereço de e-mail válido.' };
  }
  return { valid: true, normalized };
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, reason: 'A senha é obrigatória.' };
  }

  if (password.length < 8) {
    return { valid: false, reason: 'A senha deve conter no mínimo 8 caracteres.' };
  }

  if (password.length > 128) {
    return { valid: false, reason: 'A senha deve conter no máximo 128 caracteres.' };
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
  if (!secret || !storedHash) return false;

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
  const normalizedIp = (clientIp || '127.0.0.1').trim();
  const normalizedEmail = (email || '').trim().toLowerCase();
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
  readonly maxTrackedKeys: number;
  private records = new Map<string, AttemptRecord>();
  private operationsSinceCleanup = 0;

  constructor(maxAttempts: number, windowMs: number, lockoutMs: number, maxTrackedKeys = 10_000) {
    this.maxAttempts = Math.max(1, Math.floor(maxAttempts));
    this.windowMs = Math.max(1, windowMs);
    this.lockoutMs = Math.max(1, lockoutMs);
    this.maxTrackedKeys = Math.max(100, Math.floor(maxTrackedKeys));
  }

  private cleanup(now: number): void {
    // Limpeza amortizada para não percorrer o mapa a cada requisição.
    this.operationsSinceCleanup += 1;
    if (this.operationsSinceCleanup < 100 && this.records.size < this.maxTrackedKeys) return;
    this.operationsSinceCleanup = 0;

    for (const [key, record] of this.records) {
      const windowExpired = now - record.firstFailureTime > this.windowMs;
      const lockExpired = !record.lockedUntil || record.lockedUntil <= now;
      if (windowExpired && lockExpired) this.records.delete(key);
    }

    // Limite rígido contra crescimento ilimitado por chaves únicas.
    while (this.records.size > this.maxTrackedKeys) {
      const oldestKey = this.records.keys().next().value as string | undefined;
      if (oldestKey === undefined) break;
      this.records.delete(oldestKey);
    }
  }

  check(key: string): { allowed: boolean; retryAfterSeconds?: number } {
    const now = Date.now();
    this.cleanup(now);
    const record = this.records.get(key);
    if (!record) return { allowed: true };

    if (record.lockedUntil && record.lockedUntil > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((record.lockedUntil - now) / 1000) };
    }

    if (now - record.firstFailureTime > this.windowMs) {
      this.records.delete(key);
      return { allowed: true };
    }

    return { allowed: true };
  }

  recordFailure(key: string): void {
    const now = Date.now();
    this.cleanup(now);
    let record = this.records.get(key);

    if (!record || now - record.firstFailureTime > this.windowMs) {
      if (this.records.size >= this.maxTrackedKeys) {
        const oldestKey = this.records.keys().next().value as string | undefined;
        if (oldestKey !== undefined) this.records.delete(oldestKey);
      }
      this.records.set(key, { failures: 1, firstFailureTime: now });
      return;
    }

    record.failures += 1;
    if (record.failures >= this.maxAttempts) record.lockedUntil = now + this.lockoutMs;
  }

  recordSuccess(key: string): void {
    this.records.delete(key);
  }

  clear(): void {
    this.records.clear();
    this.operationsSinceCleanup = 0;
  }
}
