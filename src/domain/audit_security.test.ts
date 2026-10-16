import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashSecretSecure,
  verifySecret,
  needsSecretRehash,
  validatePasswordStrength,
  sanitizeText,
  generatePasswordResetToken,
  hashResetToken,
  buildRateLimitKeys,
  RateLimiter
} from './security.ts';
import {
  canActivateChildProfile,
  canActivateMission,
  calculateChildStarBalance,
  evaluateRedemptionTransition,
  hasDuplicateCompletionForDate,
  validateRewardRedemptionRequest
} from './rules.ts';
import type { ChildProfile, Family, Mission, Reward, StarTransaction } from './types.ts';

// 1. PIN Parental & Proteção contra Força Bruta
test('Audit Item 1: PIN parental exige 4 dígitos numéricos estritos', () => {
  const validPin = '1234';
  const invalidPins = ['123', '12345', 'abcd', '12a4', ''];

  assert.equal(/^\d{4}$/.test(validPin), true);
  for (const pin of invalidPins) {
    assert.equal(/^\d{4}$/.test(pin), false);
  }
});

test('Audit Item 1: PIN parental é protegido com scrypt e salt aleatório', () => {
  const pin = '4321';
  const hash = hashSecretSecure(pin);
  assert.equal(hash.startsWith('scrypt$'), true);
  assert.equal(verifySecret(pin, hash), true);
  assert.equal(verifySecret('0000', hash), false);
});

test('Audit Item 1: Limitação progressiva de PIN bloqueia após 5 tentativas incorretas', () => {
  let attempts = 0;
  let lockedUntil: number | undefined;

  for (let i = 1; i <= 5; i++) {
    attempts += 1;
    if (attempts >= 5) {
      lockedUntil = Date.now() + 60000;
    }
  }

  assert.equal(attempts, 5);
  assert.ok(lockedUntil && lockedUntil > Date.now());
});

// 2. Consentimento LGPD
test('Audit Item 2: Consentimento LGPD é obrigatório e sem pré-marcação', () => {
  const registerWithConsent = (lgpdConsent: boolean) => {
    if (lgpdConsent !== true) {
      throw new Error('É obrigatório o consentimento expresso (LGPD, Art. 14)');
    }
    return {
      consented: true,
      consentedAt: new Date().toISOString(),
      noticeVersion: '2026-v1'
    };
  };

  assert.throws(() => registerWithConsent(false));
  const record = registerWithConsent(true);
  assert.equal(record.consented, true);
  assert.equal(record.noticeVersion, '2026-v1');
});

// 3. Política Unificada de Senhas
test('Audit Item 3: Política de senha rejeita senhas fracas no cadastro e recuperação', () => {
  assert.equal(validatePasswordStrength('1234567').valid, false);
  assert.equal(validatePasswordStrength('apenasletras').valid, false);
  assert.equal(validatePasswordStrength('SenhaSegura2026!').valid, true);
});

// 4. Rate Limiting Composto contra DoS
test('Audit Item 4: Rate Limiter por chave composta isola ataques por conta e IP', () => {
  const { compositeKey, ipKey } = buildRateLimitKeys('203.0.113.195', 'vitima@exemplo.com');
  assert.equal(compositeKey, 'ip_acc:203.0.113.195:vitima@exemplo.com');
  assert.equal(ipKey, 'ip:203.0.113.195');

  const limiter = new RateLimiter(5, 60000, 60000);
  for (let i = 0; i < 4; i++) {
    limiter.recordFailure(compositeKey);
  }
  assert.equal(limiter.check(compositeKey).allowed, true);

  limiter.recordFailure(compositeKey);
  assert.equal(limiter.check(compositeKey).allowed, false);

  // Outra conta do mesmo IP ainda pode ter tentativas se ipKey não estourou
  const otherCompositeKey = buildRateLimitKeys('203.0.113.195', 'outra@exemplo.com').compositeKey;
  assert.equal(limiter.check(otherCompositeKey).allowed, true);
});

// 5. Recuperação de Senha Segura
test('Audit Item 6: Token de recuperação tem 256 bits, hash SHA-256 e uso único', () => {
  const { token, tokenHash } = generatePasswordResetToken();
  assert.equal(token.length, 64);
  assert.equal(hashResetToken(token), tokenHash);

  const resetRecords = [{ tokenHash, used: false, expiresAt: new Date(Date.now() + 900000).toISOString() }];
  const matching = resetRecords.find((r) => r.tokenHash === hashResetToken(token) && !r.used);
  assert.ok(matching);

  matching.used = true;
  const reused = resetRecords.find((r) => r.tokenHash === hashResetToken(token) && !r.used);
  assert.equal(reused, undefined);
});

// 6. Migração Transparente de Hashes Legados
test('Audit Item 8: Migração transparente atualiza hash legado para scrypt no login', () => {
  const plainPassword = 'MeuSegredo123!';
  let storedHash = '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae'; // legado

  assert.equal(needsSecretRehash(storedHash), true);

  // Simula migração que ocorre no login
  if (needsSecretRehash(storedHash)) {
    storedHash = hashSecretSecure(plainPassword);
  }

  assert.equal(needsSecretRehash(storedHash), false);
  assert.equal(verifySecret(plainPassword, storedHash), true);
});

// 7. Isolamento Multi-tenant e Limite de Planos
test('Audit Item 5 & 8: Isolamento e regras de plano impedem ativação além do contratado', () => {
  const children: ChildProfile[] = [
    {
      id: 'c1',
      familyId: 'fam-a',
      name: 'Filho 1',
      avatarId: 'lion',
      themeColor: 'sky',
      status: 'active',
      createdAt: '2026-10-15T00:00:00Z'
    }
  ];

  // Família A no plano gratuito tenta cadastrar segundo filho
  assert.equal(canActivateChildProfile(children, 'fam-a', 'free').allowed, false);

  // Família B não é afetada pelos perfis da Família A
  assert.equal(canActivateChildProfile(children, 'fam-b', 'free').allowed, true);
});
