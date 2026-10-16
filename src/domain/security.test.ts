import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePasswordResetToken,
  isValidEmailAddress,
  hashResetToken,
  hashSecretSecure,
  needsSecretRehash,
  RateLimiter,
  sanitizeText,
  validatePasswordStrength,
  verifySecret
} from './security.ts';

test('hashSecretSecure gera hashes únicos com salt aleatório para a mesma senha', () => {
  const password = 'MinhaSenhaSegura123!';
  const hash1 = hashSecretSecure(password);
  const hash2 = hashSecretSecure(password);

  assert.notEqual(hash1, hash2, 'Cada hash deve usar salt aleatório independente');
  assert.equal(hash1.startsWith('scrypt$'), true);
  assert.equal(verifySecret(password, hash1), true);
  assert.equal(verifySecret(password, hash2), true);
  assert.equal(verifySecret('SenhaIncorreta', hash1), false);
});

test('verifySecret suporta formato legado com upgrade para formato moderno com salt aleatório', () => {
  // Hash legado gerado com salt fixo 'rotina-magica-salt-v1'
  const legacyPassword = 'Rotina123!';
  const legacyHash = '9759a952295525021cca129da38f43a2fb5d1ab784dcf1441e5bf17df32b87ed1a70dc365c0c9bf33ca3af92a51cbb2a98d8c3a25a37d7b4c74bd2678725adab';

  assert.equal(needsSecretRehash(legacyHash), true, 'Hash legado precisa de rehash');
  assert.equal(verifySecret(legacyPassword, legacyHash), true, 'Deve verificar corretamente senha legada');

  const modernHash = hashSecretSecure(legacyPassword);
  assert.equal(needsSecretRehash(modernHash), false, 'Novo hash scrypt com salt aleatório não precisa de rehash');
});

test('verifySecret rejeita com segurança segredos legados com comprimentos UTF-8 diferentes', () => {
  // Duas strings com o mesmo número de caracteres podem ter tamanhos em bytes diferentes.
  assert.doesNotThrow(() => verifySecret('éé', 'ab'));
  assert.equal(verifySecret('éé', 'ab'), false);
  assert.equal(verifySecret('senha', 'senha'), true);
});

test('PIN parental é validado corretamente com hash e rejeita PIN errado', () => {
  const pin = '4829';
  const pinHash = hashSecretSecure(pin);

  assert.equal(verifySecret(pin, pinHash), true);
  assert.equal(verifySecret('1234', pinHash), false);
  assert.equal(verifySecret('0000', pinHash), false);
});

test('reset tokens são gerados com hash seguro e expiração', () => {
  const { token, tokenHash } = generatePasswordResetToken();
  assert.equal(typeof token, 'string');
  assert.equal(token.length >= 32, true);
  assert.equal(hashResetToken(token), tokenHash);
});

test('sanitizeText remove tags script/HTML e caracteres de controle perigosos', () => {
  const unsafe = '<script>alert("hack")</script> Missão de Estudo! <img src="x" onerror="steal()"/>';
  const clean = sanitizeText(unsafe, 60);
  assert.equal(clean.includes('<'), false);
  assert.equal(clean.includes('>'), false);
  assert.equal(clean.includes('Missão de Estudo!'), true);
});

test('sanitizeText normaliza limites de tamanho inválidos', () => {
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

test('validatePasswordStrength exige ao menos 8 caracteres e número/símbolo', () => {
  assert.equal(validatePasswordStrength('fraca').valid, false);
  assert.equal(validatePasswordStrength('oitochar').valid, false); // sem número/símbolo
  assert.equal(validatePasswordStrength('SenhaForte123!').valid, true);
  assert.equal(validatePasswordStrength('Rotina2026').valid, true);
});

test('RateLimiter bloqueia após exceder maxAttempts e permite reset após janela', () => {
  const limiter = new RateLimiter(3, 1000, 2000); // 3 tentativas, janela 1s, bloqueio 2s
  const key = 'test-ip-123';

  assert.equal(limiter.check(key).allowed, true);
  assert.equal(limiter.recordFailure(key).locked, false);
  assert.equal(limiter.recordFailure(key).locked, false);

  const third = limiter.recordFailure(key);
  assert.equal(third.locked, true);
  assert.equal(third.attemptsLeft, 0);

  // Agora deve estar bloqueado
  const checkBlocked = limiter.check(key);
  assert.equal(checkBlocked.allowed, false);
  assert.equal(typeof checkBlocked.retryAfterSeconds, 'number');

  // Sucesso reseta
  limiter.recordSuccess(key);
  assert.equal(limiter.check(key).allowed, true);
});



test('RateLimiter limita o número de chaves para evitar crescimento ilimitado de memória', () => {
  const limiter = new RateLimiter(5, 60_000, 60_000);
  for (let i = 0; i < 10_500; i += 1) {
    limiter.recordFailure(`identificador-unico-${i}`);
  }

  // A propriedade é inspecionada apenas no teste; não faz parte da API pública.
  assert.equal((limiter as any).attempts.size <= 10_000, true);
});

test('needsSecretRehash rejeita formatos scrypt incompletos ou não canônicos', () => {
  assert.equal(needsSecretRehash(hashSecretSecure('Senha123!')), false);
  assert.equal(needsSecretRehash('scrypt$incompleto'), true);
  assert.equal(needsSecretRehash('scrypt
  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});
 + 'z'.repeat(32) + '
  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});
 + 'b'.repeat(128)), true);
  assert.equal(needsSecretRehash('scrypt
  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});
 + 'a'.repeat(32) + '
  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});
 + 'b'.repeat(12)), true);
});

test('verifySecret rejeita valores vazios e hashes scrypt malformados sem lançar exceção', () => {
  assert.equal(verifySecret('', hashSecretSecure('Senha123!')), false);
  assert.equal(verifySecret('Senha123!', ''), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$incompleto'), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(100_000) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'z'.repeat(32) + '$' + 'b'.repeat(128)), false);
  assert.equal(verifySecret('Senha123!', 'scrypt$' + 'a'.repeat(32) + '$' + 'b'.repeat(12)), false);
});


test('validatePasswordStrength limita tamanho máximo antes de hashing', () => {
  assert.equal(validatePasswordStrength('A1!' + 'x'.repeat(254)).valid, false);
  assert.equal(validatePasswordStrength('A1!' + 'x'.repeat(253)).valid, true);
});
