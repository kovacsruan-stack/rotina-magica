import crypto from 'node:crypto';

/** Cria hash scrypt com salt criptograficamente aleatório. Formato: scrypt$saltHex$derivedHex. */
export function hashSecretSecure(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/** Verifica hashes modernos e formatos legados durante a migração de credenciais. */
export function verifySecret(secret: string, storedHash: string): boolean {
  // The application password policy caps credentials at 256 characters. Enforce
  // the same bound here so non-route callers cannot trigger expensive scrypt work
  // with an oversized input.
  if (typeof secret !== 'string' || secret.length > 256 || typeof storedHash !== 'string' || !storedHash || !secret) return false;

  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedDerived] = parts;
    if (!/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{128}$/i.test(expectedDerived)) return false;
    try {
      const computed = crypto.scryptSync(secret, salt, 64);
      const expected = Buffer.from(expectedDerived, 'hex');
      return computed.length === expected.length && crypto.timingSafeEqual(computed, expected);
    } catch {
      return false;
    }
  }

  // Formato legado: scrypt com salt fixo. Validar formato antes de tentar texto puro.
  if (/^[a-f0-9]{128}$/i.test(storedHash)) {
    try {
      const computed = crypto.scryptSync(secret, 'rotina-magica-salt-v1', 64);
      const expected = Buffer.from(storedHash, 'hex');
      return computed.length === expected.length && crypto.timingSafeEqual(computed, expected);
    } catch {
      return false;
    }
  }

  // Compatibilidade temporária com instalações antigas que guardavam texto puro.
  const provided = Buffer.from(secret, 'utf8');
  const expected = Buffer.from(storedHash, 'utf8');
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}

/** Retorna true quando o hash precisa migrar para o formato scrypt canônico. */
export function needsSecretRehash(storedHash: string): boolean {
  if (typeof storedHash !== 'string') return true;
  const parts = storedHash.split('$');
  return parts.length !== 3 ||
    parts[0] !== 'scrypt' ||
    !/^[a-f0-9]{32}$/i.test(parts[1] ?? '') ||
    !/^[a-f0-9]{128}$/i.test(parts[2] ?? '');
}

/** Gera token aleatório e hash para armazenamento. */
export function generatePasswordResetToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, tokenHash: hashResetToken(token) };
}

export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Remove delimitadores HTML e caracteres de controle e limita o tamanho. */
export function sanitizeText(text: string, maxLength = 500): string {
  if (typeof text !== 'string') return '';
  const limit = Number.isFinite(maxLength) ? Math.max(0, Math.floor(maxLength)) : 500;
  return text
    .replace(/[<>]/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, limit);
}

/** Validação conservadora de formato de e-mail; não confirma posse do endereço. */
export function isValidEmailAddress(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const value = email.trim();
  if (value.length < 5 || value.length > 254 || /\s/.test(value)) return false;
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  if (labels.length < 2 || labels.some((label) => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-'))) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^`{|}~-]+$/.test(local)) return false;
  return labels.every((label) => /^[a-zA-Z0-9-]+$/.test(label));
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (typeof password !== 'string' || !password) return { valid: false, reason: 'A senha é obrigatória.' };
  if (password.length < 8) return { valid: false, reason: 'A senha deve conter no mínimo 8 caracteres.' };
  if (password.length > 256) return { valid: false, reason: 'A senha deve conter no máximo 256 caracteres.' };
  if (!/[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(password)) {
    return { valid: false, reason: 'A senha deve conter pelo menos um número ou símbolo especial.' };
  }
  return { valid: true };
}

export class RateLimiter {
  private attempts = new Map<string, { count: number; lockedUntil?: number; lastAttempt: number }>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;
  private operationsSincePrune = 0;
  private readonly maxTrackedKeys = 10_000;

  constructor(maxAttempts = 5, windowMs = 60_000, lockoutMs = 60_000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.lockoutMs = lockoutMs;
  }

  private pruneExpired(now: number): void {
    this.operationsSincePrune += 1;
    if (this.operationsSincePrune < 100) return;
    this.operationsSincePrune = 0;
    for (const [key, entry] of this.attempts) {
      const lockExpired = !entry.lockedUntil || entry.lockedUntil <= now;
      if (lockExpired && now - entry.lastAttempt > this.windowMs) this.attempts.delete(key);
    }
  }

  check(key: string): { allowed: boolean; retryAfterSeconds?: number; attemptsLeft?: number } {
    const now = Date.now();
    this.pruneExpired(now);
    const entry = this.attempts.get(key);
    if (!entry) {
      // Nunca evictar um bloqueio ativo para abrir espaço a uma chave nova.
      // Sob pressão de memória, falhar fechado para identificadores ainda não rastreados.
      if (this.attempts.size >= this.maxTrackedKeys) {
        return { allowed: false, retryAfterSeconds: Math.ceil(this.windowMs / 1000), attemptsLeft: 0 };
      }
      return { allowed: true, attemptsLeft: this.maxAttempts };
    }
    if (entry.lockedUntil && entry.lockedUntil > now) {
      return { allowed: false, retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000) };
    }
    if (now - entry.lastAttempt > this.windowMs) {
      this.attempts.delete(key);
      return { allowed: true, attemptsLeft: this.maxAttempts };
    }
    const attemptsLeft = Math.max(0, this.maxAttempts - entry.count);
    return { allowed: entry.count < this.maxAttempts, attemptsLeft };
  }

  recordFailure(key: string): { locked: boolean; retryAfterSeconds?: number; attemptsLeft: number } {
    const now = Date.now();
    this.pruneExpired(now);
    const existing = this.attempts.get(key);
    if (!existing && this.attempts.size >= this.maxTrackedKeys) {
      return { locked: true, retryAfterSeconds: Math.ceil(this.windowMs / 1000), attemptsLeft: 0 };
    }
    const entry = existing || { count: 0, lastAttempt: now };
    if (now - entry.lastAttempt > this.windowMs) entry.count = 0;
    entry.count += 1;
    entry.lastAttempt = now;
    if (entry.count >= this.maxAttempts) {
      entry.lockedUntil = now + this.lockoutMs;
      this.attempts.set(key, entry);
      return { locked: true, retryAfterSeconds: Math.ceil(this.lockoutMs / 1000), attemptsLeft: 0 };
    }
    this.attempts.set(key, entry);
    return { locked: false, attemptsLeft: this.maxAttempts - entry.count };
  }

  recordSuccess(key: string): void {
    this.attempts.delete(key);
  }
}

export function buildRateLimitKeys(ip: string, email: string): { compositeKey: string; ipKey: string } {
  const cleanIp = (ip || '127.0.0.1').replace(/[^a-zA-Z0-9.:_-]/g, '');
  const cleanEmail = (email || '').trim().toLowerCase();
  return { compositeKey: `ip_acc:${cleanIp}:${cleanEmail}`, ipKey: `ip:${cleanIp}` };
}
