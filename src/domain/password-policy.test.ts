import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePasswordStrength } from './password-policy.ts';

test('password policy accepts sufficiently long passwords with a number', () => {
  assert.deepEqual(validatePasswordStrength('familia2026'), { valid: true });
});

test('password policy accepts special symbols supported by the server', () => {
  for (const symbol of ['!', '@', '#', '$', '%', '^', '&', '*', '(', ')', ',', '.', '?', ':', '"', '{', '}', '|', '<', '>', '_', '-', '+', '~', String.fromCharCode(96), '[', ']', String.fromCharCode(92), '/', '=', "'", ';']) {
    assert.equal(validatePasswordStrength('rotina' + symbol + 'magica').valid, true, 'symbol ' + symbol);
  }
});

test('password policy rejects empty, short, long and symbol-free passwords', () => {
  assert.equal(validatePasswordStrength('').valid, false);
  assert.equal(validatePasswordStrength('abc123').valid, false);
  assert.equal(validatePasswordStrength('a'.repeat(129) + '1').valid, false);
  assert.equal(validatePasswordStrength('somenteletras').valid, false);
});
