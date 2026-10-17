import test from 'node:test';
import assert from 'node:assert/strict';
import { getRewardIcon } from './localization.ts';

test('reward icon renderer preserves template emoji and maps legacy icon names', () => {
  assert.equal(getRewardIcon('🎬'), '🎬');
  assert.equal(getRewardIcon('🌳'), '🌳');
  assert.equal(getRewardIcon('gift'), '🎁');
  assert.equal(getRewardIcon('sparkles'), '✨');
  assert.equal(getRewardIcon('gamepad'), '🎮');
});

test('reward icon renderer safely falls back for blank or unsupported legacy names', () => {
  assert.equal(getRewardIcon(undefined), '🎁');
  assert.equal(getRewardIcon('   '), '🎁');
  assert.equal(getRewardIcon('unknown-icon'), '🎁');
  assert.equal(getRewardIcon('x'.repeat(17)), '🎁');
});
