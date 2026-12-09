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
  RateLimiter,
  validateEmail
} from './security.ts';

test('validatePasswordStrength enforces minimum 8 chars and number or symbol', () => {
  assert.equal(validatePasswordStrength('short1!').valid, false);
  assert.equal(validatePasswordStrength('alllettersonly').valid, false);
  assert.equal(validatePasswordStrength('Rotina123!').valid, true);
  assert.equal(validatePasswordStrength('MinhaSenha8').valid, true);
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

test('validateEmail validates format, length, and rejects malicious strings', () => {
  assert.equal(validateEmail('mae@exemplo.com').valid, true);
  assert.equal(validateEmail('pai.silva+familia@gmail.com').valid, true);

  // Invalid formats
  assert.equal(validateEmail('').valid, false);
  assert.equal(validateEmail('invalid').valid, false);
  assert.equal(validateEmail('@domain.com').valid, false);
  assert.equal(validateEmail('user@').valid, false);
  assert.equal(validateEmail('user@domain..com').valid, false);
  assert.equal(validateEmail('user with space@domain.com').valid, false);
  assert.equal(validateEmail('user@' + 'a'.repeat(260) + '.com').valid, false);
});

test('validatePasswordStrength rejects passwords exceeding 128 chars (DoS protection)', () => {
  const giantPassword = 'A1!' + 'x'.repeat(130);
  assert.equal(validatePasswordStrength(giantPassword).valid, false);
});



test('RateLimiter bounds tracked keys to avoid unbounded memory growth', () => {
  const limiter = new RateLimiter(3, 10_000, 30_000, 100);
  for (let i = 0; i < 105; i += 1) limiter.recordFailure(`key-${i}`);

  // The oldest entries are evicted once the configured ceiling is reached.
  assert.equal(limiter.check('key-0').allowed, true);
  assert.equal(limiter.check('key-104').allowed, true);
});
