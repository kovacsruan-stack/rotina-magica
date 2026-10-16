import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const script = path.resolve('scripts/audit-json-store.mjs');

function runAudit(db) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'rotina-magica-audit-'));
  const file = path.join(dir, 'fixture.json');
  const raw = JSON.stringify(db, null, 2);
  writeFileSync(file, raw, 'utf8');
  try {
    const result = spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
    return { ...result, report: result.stdout ? JSON.parse(result.stdout) : null, source: readFileSync(file, 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function validDb() {
  return {
    families: [{ id: 'family-a', email: 'private@example.test', passwordHash: 'never-print-this', parentPinHash: 'also-secret' }],
    children: [{ id: 'child-a', familyId: 'family-a' }],
    missions: [{ id: 'mission-a', familyId: 'family-a', childId: 'child-a' }],
    completions: [{ id: 'completion-a', familyId: 'family-a', missionId: 'mission-a', childId: 'child-a' }],
    transactions: [{ id: 'tx-a', familyId: 'family-a', childId: 'child-a', type: 'mission_reward', referenceId: 'completion-a', amount: 5 }],
    rewards: [{ id: 'reward-a', familyId: 'family-a', authorizedChildId: 'child-a' }],
    redemptions: [{ id: 'redemption-a', familyId: 'family-a', rewardId: 'reward-a', childId: 'child-a' }],
    sessions: [{ token: 'session-secret', familyId: 'family-a' }],
    passwordResetTokens: [{ tokenHash: 'reset-secret', familyId: 'family-a' }],
    processedStripeEventIds: ['evt-1']
  };
}

test('reports record counts and checksum without exposing secrets', () => {
  const result = runAudit(validDb());
  assert.equal(result.status, 0);
  assert.equal(result.report.readOnly, true);
  assert.equal(result.report.counts.families, 1);
  assert.match(result.report.checksumSha256, /^[a-f0-9]{64}$/);
  for (const secret of ['private@example.test', 'never-print-this', 'also-secret', 'session-secret', 'reset-secret']) {
    assert.equal(result.stdout.includes(secret), false);
  }
  assert.equal(result.source, JSON.stringify(validDb(), null, 2));
});

test('flags cross-family/orphan relationships with a warning exit code', () => {
  const db = validDb();
  db.children[0].familyId = 'family-missing';
  const result = runAudit(db);
  assert.equal(result.status, 1);
  assert.ok(result.report.warnings.length > 0);
  assert.equal(result.report.orphans.childrenWithoutFamily, 1);
});

test('fails closed for a missing required collection', () => {
  const db = validDb();
  delete db.sessions;
  const result = runAudit(db);
  assert.equal(result.status, 2);
  assert.ok(result.report.errors.some((item) => item.includes('sessions')));
});
