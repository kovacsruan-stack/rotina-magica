import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldApplySnapshotVersion } from './persistence.ts';

test('snapshot version guard accepts only equal or newer safe database versions', () => {
  assert.equal(shouldApplySnapshotVersion(0, 1), true);
  assert.equal(shouldApplySnapshotVersion(4, 4), true);
  assert.equal(shouldApplySnapshotVersion(4, 5), true);
  assert.equal(shouldApplySnapshotVersion(5, 4), false);
  assert.equal(shouldApplySnapshotVersion(-1, 1), false);
  assert.equal(shouldApplySnapshotVersion(1, 0), false);
  assert.equal(shouldApplySnapshotVersion(1, Number.NaN), false);
  assert.equal(shouldApplySnapshotVersion(1, Number.MAX_SAFE_INTEGER + 1), false);
});
