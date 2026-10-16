import crypto from 'node:crypto';

/**
 * Cria um hash seguro usando scrypt com salt aleatório criptográfico (32 bytes)
 * Formato gerado: scrypt$saltHex$derivedHex
 */
export function hashSecretSecure(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Verifica um segredo (senha ou PIN) contra o hash armazenado.
 * Suporta o formato moderno scrypt com salt aleatório e formato legado fixo (para migração sem perda de acesso).
 */
export function verifySecret(secret: string, storedHash: string): boolean {
  if (!storedHash || !secret) return false;

  // Formato moderno: scrypt$salt$hash
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedDerived] = parts;
    // Reject malformed/oversized values before invoking the expensive KDF.
    // The canonical format uses a 16-byte salt and a 64-byte derived key.
    if (!/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{128}$/i.test(expectedDerived)) {
      return false;
    }
    try {
      const computed = crypto.scryptSync(secret, salt, 64).toString('hex');
      const a = Buffer.from(computed, 'hex');
      const b = Buffer.from(expectedDerived, 'hex');
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  // Compatibilidade com o hash legado scrypt usando salt fixo.
  // Hashes antigos possuem 128 caracteres hexadecimais; valide-os antes de
  // considerar o valor como texto puro, evitando aceitar o próprio hash como senha.
  if (/^[a-f0-9]{128}$/i.test(storedHash)) {
    const legacySalt = 'rotina-magica-salt-v1';
    try {
      const computed = crypto.scryptSync(secret, legacySalt, 64);
      const expected = Buffer.from(storedHash, 'hex');
      if (computed.length !== expected.length) return false;
      return crypto.timingSafeEqual(computed, expected);
    } catch {
      return false;
    }
  }

  // Último recurso para instalações antigas que armazenavam o segredo em texto puro.
  // A comparação em bytes evita exceções com caracteres UTF-8 multibyte.
  const providedBytes = Buffer.from(secret, 'utf8');
  const storedBytes = Buffer.from(storedHash, 'utf8');
  if (providedBytes.length !== storedBytes.length) return false;
  return crypto.timingSafeEqual(providedBytes, storedBytes);
}

/**
 * Verifica se o hash armazenado precisa de upgrade para o formato moderno com salt aleatório
 */
export function needsSecretRehash(storedHash: string): boolean {
  if (typeof storedHash !== 'string') return true;
  const parts = storedHash.split('

/**
 * Gera um token seguro para reset de senha e retorna o token em claro (para envio seguro) e o hash para armazenamento
 */
export function generatePasswordResetToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, tokenHash };
}

/**
 * Calcula o hash sha256 de um token para comparação no banco
 */
export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Sanitiza texto de entrada removendo caracteres perigosos de injeção ou controle
 */
export function sanitizeText(text: string, maxLength = 500): string {
  if (typeof text !== 'string') return '';
  // Não deixe limites inválidos (NaN, infinito ou negativos) contornarem a intenção
  // de limitar o tamanho de texto fornecido pelo usuário.
  const limit = Number.isFinite(maxLength) ? Math.max(0, Math.floor(maxLength)) : 500;
  return text
    .replace(/[<>]/g, '') // Remove delimitadores HTML
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove caracteres de controle ASCII
    .trim()
    .slice(0, limit);
}

/**
 * Validação conservadora de e-mail para rejeitar entradas obviamente inválidas.
 * A confirmação de posse continua dependendo do fluxo de verificação por e-mail.
 */
export function isValidEmailAddress(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const value = email.trim();
  if (value.length < 5 || value.length > 254) return false;
  if (/\s/.test(value)) return false;
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  if (labels.length < 2 || labels.some((label) => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-'))) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  return labels.every((label) => /^[a-zA-Z0-9-]+$/.test(label));
}

/**
 * Validação de força de senha para novos cadastros e redefinições
 */
export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, reason: 'A senha é obrigatória.' };
  }
  if (password.length < 8) {
    return { valid: false, reason: 'A senha deve conter no mínimo 8 caracteres.' };
  }
  // Keep expensive password hashing bounded even when the HTTP body is valid JSON.
  if (password.length > 256) {
    return { valid: false, reason: 'A senha deve conter no máximo 256 caracteres.' };
  }
  const hasDigitOrSpecial = /[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(password);
  if (!hasDigitOrSpecial) {
    return { valid: false, reason: 'A senha deve conter pelo menos um número ou símbolo especial.' };
  }
  return { valid: true };
}

/**
 * Gerenciador de limitação de taxa (Rate Limiter) em memória com bloqueio progressivo
 */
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
    // Chaves de IP/e-mail podem ser controladas por clientes; limitar o mapa evita
    // crescimento ilimitado de memória em ataques com muitos identificadores únicos.
    this.operationsSincePrune += 1;
    if (this.operationsSincePrune < 100 && this.attempts.size < this.maxTrackedKeys) return;
    this.operationsSincePrune = 0;

    for (const [trackedKey, entry] of this.attempts) {
      const lockExpired = !entry.lockedUntil || entry.lockedUntil <= now;
      if (lockExpired && now - entry.lastAttempt > this.windowMs) {
        this.attempts.delete(trackedKey);
      }
    }

    // Sob pressão, descartar primeiro as entradas mais antigas. Isso falha de forma
    // segura: o limitador pode exigir nova tentativa, nunca concede privilégios.
    while (this.attempts.size >= this.maxTrackedKeys) {
      const oldestKey = this.attempts.keys().next().value;
      if (oldestKey === undefined) break;
      this.attempts.delete(oldestKey);
    }
  }

  public check(key: string): { allowed: boolean; retryAfterSeconds?: number; attemptsLeft?: number } {
    const now = Date.now();
    this.pruneExpired(now);
    const entry = this.attempts.get(key);

    if (!entry) {
      return { allowed: true, attemptsLeft: this.maxAttempts };
    }

    if (entry.lockedUntil && entry.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((entry.lockedUntil - now) / 1000);
      return { allowed: false, retryAfterSeconds };
    }

    // Se a janela expirou, resetamos
    if (now - entry.lastAttempt > this.windowMs) {
      this.attempts.delete(key);
      return { allowed: true, attemptsLeft: this.maxAttempts };
    }

    const attemptsLeft = Math.max(0, this.maxAttempts - entry.count);
    return { allowed: entry.count < this.maxAttempts, attemptsLeft };
  }

  public recordFailure(key: string): { locked: boolean; retryAfterSeconds?: number; attemptsLeft: number } {
    const now = Date.now();
    this.pruneExpired(now);
    const entry = this.attempts.get(key) || { count: 0, lastAttempt: now };

    // Reset se janela expirou
    if (now - entry.lastAttempt > this.windowMs) {
      entry.count = 0;
    }

    entry.count += 1;
    entry.lastAttempt = now;

    if (entry.count >= this.maxAttempts) {
      entry.lockedUntil = now + this.lockoutMs;
      this.attempts.set(key, entry);
      return {
        locked: true,
        retryAfterSeconds: Math.ceil(this.lockoutMs / 1000),
        attemptsLeft: 0
      };
    }

    this.attempts.set(key, entry);
    return {
      locked: false,
      attemptsLeft: this.maxAttempts - entry.count
    };
  }

  public recordSuccess(key: string): void {
    this.attempts.delete(key);
  }
}

/**
 * Constrói chaves para rate limiting evitando travamento malicioso de contas:
 * - compositeKey (ip + email): bloqueia tentativas de força bruta de um atacante sem travar o usuário legítimo em outro IP.
 * - ipKey (somente ip): mitiga ataques de credential stuffing contra múltiplos e-mails pelo mesmo atacante.
 */
export function buildRateLimitKeys(ip: string, email: string): { compositeKey: string; ipKey: string } {
  const cleanIp = (ip || '127.0.0.1').replace(/[^a-zA-Z0-9.:_-]/g, '');
  const cleanEmail = (email || '').trim().toLowerCase();
  return {
    compositeKey: `ip_acc:${cleanIp}:${cleanEmail}`,
    ipKey: `ip:${cleanIp}`
  };
}
);
  // Only the exact canonical representation is considered current. Malformed
  // scrypt strings must not be mistaken for hashes that need no migration.
  return parts.length !== 3 ||
    parts[0] !== 'scrypt' ||
    !/^[a-f0-9]{32}$/i.test(parts[1]) ||
    !/^[a-f0-9]{128}$/i.test(parts[2]);
}

/**
 * Gera um token seguro para reset de senha e retorna o token em claro (para envio seguro) e o hash para armazenamento
 */
export function generatePasswordResetToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, tokenHash };
}

/**
 * Calcula o hash sha256 de um token para comparação no banco
 */
export function hashResetToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Sanitiza texto de entrada removendo caracteres perigosos de injeção ou controle
 */
export function sanitizeText(text: string, maxLength = 500): string {
  if (typeof text !== 'string') return '';
  // Não deixe limites inválidos (NaN, infinito ou negativos) contornarem a intenção
  // de limitar o tamanho de texto fornecido pelo usuário.
  const limit = Number.isFinite(maxLength) ? Math.max(0, Math.floor(maxLength)) : 500;
  return text
    .replace(/[<>]/g, '') // Remove delimitadores HTML
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove caracteres de controle ASCII
    .trim()
    .slice(0, limit);
}

/**
 * Validação conservadora de e-mail para rejeitar entradas obviamente inválidas.
 * A confirmação de posse continua dependendo do fluxo de verificação por e-mail.
 */
export function isValidEmailAddress(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const value = email.trim();
  if (value.length < 5 || value.length > 254) return false;
  if (/\s/.test(value)) return false;
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length > 64 || domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  if (labels.length < 2 || labels.some((label) => !label || label.length > 63 || label.startsWith('-') || label.endsWith('-'))) return false;
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  return labels.every((label) => /^[a-zA-Z0-9-]+$/.test(label));
}

/**
 * Validação de força de senha para novos cadastros e redefinições
 */
export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, reason: 'A senha é obrigatória.' };
  }
  if (password.length < 8) {
    return { valid: false, reason: 'A senha deve conter no mínimo 8 caracteres.' };
  }
  const hasDigitOrSpecial = /[\d!@#$%^&*(),.?":{}|<>_\-=+]/.test(password);
  if (!hasDigitOrSpecial) {
    return { valid: false, reason: 'A senha deve conter pelo menos um número ou símbolo especial.' };
  }
  return { valid: true };
}

/**
 * Gerenciador de limitação de taxa (Rate Limiter) em memória com bloqueio progressivo
 */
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
    // Chaves de IP/e-mail podem ser controladas por clientes; limitar o mapa evita
    // crescimento ilimitado de memória em ataques com muitos identificadores únicos.
    this.operationsSincePrune += 1;
    if (this.operationsSincePrune < 100 && this.attempts.size < this.maxTrackedKeys) return;
    this.operationsSincePrune = 0;

    for (const [trackedKey, entry] of this.attempts) {
      const lockExpired = !entry.lockedUntil || entry.lockedUntil <= now;
      if (lockExpired && now - entry.lastAttempt > this.windowMs) {
        this.attempts.delete(trackedKey);
      }
    }

    // Sob pressão, descartar primeiro as entradas mais antigas. Isso falha de forma
    // segura: o limitador pode exigir nova tentativa, nunca concede privilégios.
    while (this.attempts.size >= this.maxTrackedKeys) {
      const oldestKey = this.attempts.keys().next().value;
      if (oldestKey === undefined) break;
      this.attempts.delete(oldestKey);
    }
  }

  public check(key: string): { allowed: boolean; retryAfterSeconds?: number; attemptsLeft?: number } {
    const now = Date.now();
    this.pruneExpired(now);
    const entry = this.attempts.get(key);

    if (!entry) {
      return { allowed: true, attemptsLeft: this.maxAttempts };
    }

    if (entry.lockedUntil && entry.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((entry.lockedUntil - now) / 1000);
      return { allowed: false, retryAfterSeconds };
    }

    // Se a janela expirou, resetamos
    if (now - entry.lastAttempt > this.windowMs) {
      this.attempts.delete(key);
      return { allowed: true, attemptsLeft: this.maxAttempts };
    }

    const attemptsLeft = Math.max(0, this.maxAttempts - entry.count);
    return { allowed: entry.count < this.maxAttempts, attemptsLeft };
  }

  public recordFailure(key: string): { locked: boolean; retryAfterSeconds?: number; attemptsLeft: number } {
    const now = Date.now();
    this.pruneExpired(now);
    const entry = this.attempts.get(key) || { count: 0, lastAttempt: now };

    // Reset se janela expirou
    if (now - entry.lastAttempt > this.windowMs) {
      entry.count = 0;
    }

    entry.count += 1;
    entry.lastAttempt = now;

    if (entry.count >= this.maxAttempts) {
      entry.lockedUntil = now + this.lockoutMs;
      this.attempts.set(key, entry);
      return {
        locked: true,
        retryAfterSeconds: Math.ceil(this.lockoutMs / 1000),
        attemptsLeft: 0
      };
    }

    this.attempts.set(key, entry);
    return {
      locked: false,
      attemptsLeft: this.maxAttempts - entry.count
    };
  }

  public recordSuccess(key: string): void {
    this.attempts.delete(key);
  }
}

/**
 * Constrói chaves para rate limiting evitando travamento malicioso de contas:
 * - compositeKey (ip + email): bloqueia tentativas de força bruta de um atacante sem travar o usuário legítimo em outro IP.
 * - ipKey (somente ip): mitiga ataques de credential stuffing contra múltiplos e-mails pelo mesmo atacante.
 */
export function buildRateLimitKeys(ip: string, email: string): { compositeKey: string; ipKey: string } {
  const cleanIp = (ip || '127.0.0.1').replace(/[^a-zA-Z0-9.:_-]/g, '');
  const cleanEmail = (email || '').trim().toLowerCase();
  return {
    compositeKey: `ip_acc:${cleanIp}:${cleanEmail}`,
    ipKey: `ip:${cleanIp}`
  };
}
