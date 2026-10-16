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

test('validatePasswordStrength enforces minimum 8 chars and number or symbol', () => {
  assert.equal(validatePasswordStrength('short1!').valid, false);
  assert.equal(validatePasswordStrength('alllettersonly').valid, false);
  assert.equal(validatePasswordStrength('Rotina123!').valid, true);
  assert.equal(validatePasswordStrength('MinhaSenha8').valid, true);
  assert.equal(validatePasswordStrength('A1!' + 'x'.repeat(1024)).valid, false);
});

test('hashSecretSecure uses scrypt with random salt and matches with verifySecret', () => {
  const password = 'SuperSecret123!';
  const hash1 = hashSecretSecure(password);
  const hash2 = hashSecretSecure(password);

  // Salts must be random, so two hashes of the same password differ
  assert.notEqual(hash1, hash2);
  assert.equal(hash1.startsWith('scrypt$'), true);
  assert.equal(needsSecretRehash(hash1), false);

  assert.equal(verifySecret(password, hash1), true);
  assert.equal(verifySecret('wrong-password', hash1), false);
  assert.equal(verifySecret('x'.repeat(1025), hash1), false);
});

test('verifySecret supports legacy hashes and flags them for rehash', () => {
  const legacySha256 = '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae'; // sha256('foo')
  assert.equal(verifySecret('foo', legacySha256), true);
  assert.equal(verifySecret('bar', legacySha256), false);
  assert.equal(needsSecretRehash(legacySha256), true);
});

test('sanitizeText strips dangerous tags and limits length', () => {
  const input = '<script>alert("hack")</script>Tim Oliveira';
  const clean = sanitizeText(input, 50);
  assert.equal(clean.includes('<script>'), false);
  assert.equal(clean, 'alert("hack")Tim Oliveira');

  const long = 'A'.repeat(300);
  assert.equal(sanitizeText(long, 50).length, 50);

  // International names and non-Latin scripts must not be silently destroyed.
  assert.equal(sanitizeText('李小龍'), '李小龍');
  assert.equal(sanitizeText('Ирина Петрова'), 'Ирина Петрова');
  assert.equal(sanitizeText('محمد علي'), 'محمد علي');
  assert.equal(sanitizeText('Nome' + String.fromCharCode(0) + 'Seguro'), 'NomeSeguro');
  assert.equal(sanitizeText('Texto', -1), '');
});

test('generatePasswordResetToken creates unique 256-bit token and matching hash', () => {
  const { token, tokenHash } = generatePasswordResetToken();
  assert.equal(token.length, 64);
  assert.equal(tokenHash.length, 64);
  assert.equal(hashResetToken(token), tokenHash);
});

test('buildRateLimitKeys builds isolated keys for composite and ip level', () => {
  const keys = buildRateLimitKeys('192.168.1.1', 'Teste@Exemplo.com');
  assert.equal(keys.compositeKey, 'ip_acc:192.168.1.1:teste@exemplo.com');
  assert.equal(keys.ipKey, 'ip:192.168.1.1');
  assert.equal(buildRateLimitKeys('a'.repeat(100), 'e'.repeat(1000)).compositeKey.length, 64 + 254 + 8);
});

test('RateLimiter locks after maxAttempts failures and resets on success', () => {
  const limiter = new RateLimiter(3, 10000, 30000);
  const key = 'test-ip-key';

  assert.equal(limiter.check(key).allowed, true);
  limiter.recordFailure(key);
  limiter.recordFailure(key);
  assert.equal(limiter.check(key).allowed, true);

  limiter.recordFailure(key); // 3rd failure triggers lockout
  const check = limiter.check(key);
  assert.equal(check.allowed, false);
  assert.ok(check.retryAfterSeconds! > 0);

  // Success resets
  limiter.recordSuccess(key);
  assert.equal(limiter.check(key).allowed, true);
});


test('RateLimiter bounds memory and fails closed for new keys at capacity', () => {
  const limiter = new RateLimiter(3, 60_000, 60_000, 2);
  limiter.recordFailure('ip:a');
  limiter.recordFailure('ip:b');

  // Existing entries are not evicted to accommodate attacker-controlled keys.
  assert.equal(limiter.check('ip:c').allowed, false);
  limiter.recordFailure('ip:c');
  assert.equal(limiter.check('ip:c').allowed, false);

  // Existing keys retain their own independent attempt history.
  assert.equal(limiter.check('ip:a').allowed, true);
  limiter.clear();
  assert.equal(limiter.check('ip:c').allowed, true);
});
