import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePasswordResetToken, isValidEmailAddress, hashResetToken, hashSecretSecure,
  needsSecretRehash, RateLimiter, sanitizeText, validatePasswordStrength, verifySecret
} from './security.ts';

test('hashSecretSecure gera hashes únicos com salt aleatório para a mesma senha', () => {
  const password = 'MinhaSenhaSegura123!';
  const hash1 = hashSecretSecure(password);
  const hash2 = hashSecretSecure(password);
  assert.notEqual(hash1, hash2);
  assert.equal(hash1.startsWith('scrypt$'), true);
  assert.equal(verifySecret(password, hash1), true);
  assert.equal(verifySecret(password, hash2), true);
  assert.equal(verifySecret('SenhaIncorreta', hash1), false);
});

test('verifySecret suporta hash legado e solicita upgrade para o formato moderno', () => {
  const legacyPassword = 'Rotina123!';
  const legacyHash = '9759a952295525021cca129da38f43a2fb5d1ab784dcf1441e5bf17df32b87ed1a70dc365c0c9bf33ca3af92a51cbb2a98d8c3a25a37d7b4c74bd2678725adab';
  assert.equal(needsSecretRehash(legacyHash), true);
  assert.equal(verifySecret(legacyPassword, legacyHash), true);
  assert.equal(needsSecretRehash(hashSecretSecure(legacyPassword)), false);
});

test('verifySecret compara segredos legados sem exceção para UTF-8 multibyte', () => {
  assert.doesNotThrow(() => verifySecret('éé', 'ab'));
  assert.equal(verifySecret('éé', 'ab'), false);
  assert.equal(verifySecret('senha', 'senha'), true);
});

test('PIN parental pode ser verificado com hash seguro', () => {
  const hash = hashSecretSecure('4829');
  assert.equal(verifySecret('4829', hash), true);
  assert.equal(verifySecret('1234', hash), false);
});

test('tokens de reset têm entropia e hash de armazenamento consistente', () => {
  const { token, tokenHash } = generatePasswordResetToken();
  assert.equal(typeof token, 'string');
  assert.equal(token.length, 64);
  assert.equal(hashResetToken(token), tokenHash);
});

test('sanitizeText remove delimitadores HTML e caracteres de controle', () => {
  const clean = sanitizeText('<script>alert("hack")</script> Missão\u0000 de Estudo! <img src="x"/>', 60);
  assert.equal(clean.includes('<'), false);
  assert.equal(clean.includes('>'), false);
  assert.equal(clean.includes('\u0000'), false);
  assert.equal(clean.includes('Missão de Estudo!'), true);
});

test('sanitizeText aplica limites válidos e normaliza limites inválidos', () => {
  assert.equal(sanitizeText('abcdef', 3), 'abc');
  assert.equal(sanitizeText('abcdef', -1), '');
  assert.equal(sanitizeText('abcdef', Number.NaN), 'abcdef');
});

test('isValidEmailAddress aceita formatos comuns e rejeita entradas inválidas', () => {
  for (const email of ['familia@example.com', 'ruan.kovacs+teste@sub.example.com', 'a_b@example.co']) {
    assert.equal(isValidEmailAddress(email), true, email);
  }
  for (const email of ['', 'abc', '@example.com', 'user@', 'user@example', 'user name@example.com', 'user..name@example.com', 'user@example..com', 'user@-example.com', 'user@example-.com', 'user@@example.com', 'a'.repeat(250) + '@example.com', null, 123]) {
    assert.equal(isValidEmailAddress(email), false, String(email));
  }
});

test('validatePasswordStrength exige tamanho mínimo e número/símbolo', () => {
  assert.equal(validatePasswordStrength('fraca').valid, false);
  assert.equal(validatePasswordStrength('oitochar').valid, false);
  assert.equal(validatePasswordStrength('SenhaForte123!').valid, true);
  assert.equal(validatePasswordStrength('Rotina2026').valid, true);
});

test('validatePasswordStrength limita tamanho máximo antes do hashing', () => {
  assert.equal(validatePasswordStrength('A1!' + 'x'.repeat(254)).valid, false);
  assert.equal(validatePasswordStrength('A1!' + 'x'.repeat(253)).valid, true);
});

test('RateLimiter bloqueia após exceder tentativas e permite reset explícito', () => {
  const limiter = new RateLimiter(3, 1000, 2000);
  const key = 'test-ip-123';
  assert.equal(limiter.check(key).allowed, true);
  assert.equal(limiter.recordFailure(key).locked, false);
  assert.equal(limiter.recordFailure(key).locked, false);
  const third = limiter.recordFailure(key);
  assert.equal(third.locked, true);
  assert.equal(third.attemptsLeft, 0);
  assert.equal(limiter.check(key).allowed, false);
  assert.equal(typeof limiter.check(key).retryAfterSeconds, 'number');
  limiter.recordSuccess(key);
  assert.equal(limiter.check(key).allowed, true);
});

test('RateLimiter limita o número de chaves rastreadas', () => {
  const limiter = new RateLimiter(5, 60_000, 60_000);
  for (let i = 0; i < 10_500; i += 1) limiter.recordFailure(`identificador-unico-${i}`);
  assert.equal((limiter as any).attempts.size <= 10_000, true);
});

test('needsSecretRehash rejeita formatos scrypt incompletos ou não canônicos', () => {
  assert.equal(needsSecretRehash(hashSecretSecure('Senha123!')), false);
  assert.equal(needsSecretRehash('scrypt$incompleto'), true);
  assert.equal(needsSecretRehash('scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), true);
  assert.equal(needsSecretRehash('scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), true);
});

test('verifySecret rejeita senhas acima do limite antes de executar scrypt', () => {
  const oversized = 'A1!' + 'x'.repeat(254);
  assert.equal(oversized.length, 257);
  assert.equal(verifySecret(oversized, 'scrypt  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});

test('RateLimiter preserva bloqueios ativos quando a capacidade de chaves está cheia', () => {
  const limiter = new RateLimiter(1, 60_000, 60_000);
  for (let i = 0; i < 10_000; i += 1) limiter.recordFailure(`chave-bloqueada-${i}`);
  assert.equal(limiter.check('chave-bloqueada-0').allowed, false);
  assert.equal(limiter.check('chave-nova-nao-rastreada').allowed, false);
  assert.equal((limiter as any).attempts.size, 10_000);
});
 + 'a'.repeat(32) + '  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});

test('RateLimiter preserva bloqueios ativos quando a capacidade de chaves está cheia', () => {
  const limiter = new RateLimiter(1, 60_000, 60_000);
  for (let i = 0; i < 10_000; i += 1) limiter.recordFailure(`chave-bloqueada-${i}`);
  assert.equal(limiter.check('chave-bloqueada-0').allowed, false);
  assert.equal(limiter.check('chave-nova-nao-rastreada').allowed, false);
  assert.equal((limiter as any).attempts.size, 10_000);
});
 + 'b'.repeat(128)), false);
});

test('verifySecret rejeita formatos scrypt malformados sem executar hash', () => {
  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});

test('RateLimiter preserva bloqueios ativos quando a capacidade de chaves está cheia', () => {
  const limiter = new RateLimiter(1, 60_000, 60_000);
  for (let i = 0; i < 10_000; i += 1) limiter.recordFailure(`chave-bloqueada-${i}`);
  assert.equal(limiter.check('chave-bloqueada-0').allowed, false);
  assert.equal(limiter.check('chave-nova-nao-rastreada').allowed, false);
  assert.equal((limiter as any).attempts.size, 10_000);
});
