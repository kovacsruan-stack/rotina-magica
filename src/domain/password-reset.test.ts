import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPasswordResetUrl, isValidPasswordResetToken } from './password-reset.ts';

const token = 'a'.repeat(64);

test('password reset tokens require exactly 64 lowercase hexadecimal characters', () => {
  assert.equal(isValidPasswordResetToken(token), true);
  assert.equal(isValidPasswordResetToken('A'.repeat(64)), false);
  assert.equal(isValidPasswordResetToken('a'.repeat(63)), false);
  assert.equal(isValidPasswordResetToken('a'.repeat(65)), false);
  assert.equal(isValidPasswordResetToken(null), false);
  assert.equal(isValidPasswordResetToken({ token }), false);
});

test('password reset URLs place the one-time token in the fragment, not the query', () => {
  const url = buildPasswordResetUrl('https://example.test/app', token, true);
  assert.ok(url);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.pathname, '/');
  assert.equal(url.search, '');
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('resetToken'), token);
});

test('production password reset URLs reject insecure or invalid origins', () => {
  assert.equal(buildPasswordResetUrl('http://example.test', token, true), null);
  assert.equal(buildPasswordResetUrl('not a URL', token, true), null);
  assert.equal(buildPasswordResetUrl('https://example.test', 'bad-token', true), null);
});

test('local development may use HTTP but still requires a valid token and origin', () => {
  const url = buildPasswordResetUrl('http://localhost:3000', token, false);
  assert.ok(url);
  assert.equal(url.protocol, 'http:');
});
