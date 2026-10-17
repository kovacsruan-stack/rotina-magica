import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSnapshotIntegrity, type PersistedSnapshot } from './migration-validation.ts';

function validSnapshot(overrides: Partial<PersistedSnapshot> = {}): PersistedSnapshot {
  return {
    families: [{ id: 'family-1' }],
    sessions: [],
    passwordResetTokens: [],
    children: [],
    missions: [],
    completions: [],
    transactions: [],
    rewards: [],
    redemptions: [],
    familyMembers: [],
    familyInviteTokens: [],
    processedStripeEventIds: [],
    ...overrides
  };
}

test('migration accepts a consistent snapshot and legacy optional collections', () => {
  assert.doesNotThrow(() => validateSnapshotIntegrity(validSnapshot()));
});

test('migration rejects duplicate family IDs and duplicate entity IDs', () => {
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({ families: [{ id: 'family-1' }, { id: 'family-1' }] })),
    /ID de família duplicado/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      children: [
        { id: 'child-1', familyId: 'family-1' },
        { id: 'child-1', familyId: 'family-1' }
      ]
    })),
    /ID duplicado em children/
  );
});

test('migration rejects records and sessions linked to nonexistent families', () => {
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({ rewards: [{ id: 'reward-1', familyId: 'missing' }] })),
    /família inexistente/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({ sessions: [{ token: 'session-1', familyId: 'missing' }] })),
    /Sessão inválida/
  );
});

test('migration rejects orphaned or duplicated reset and invite tokens', () => {
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      passwordResetTokens: [{ tokenHash: 'reset-hash', familyId: 'family-1', familyMemberId: 'missing' }]
    })),
    /responsável inexistente/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      familyInviteTokens: [
        { tokenHash: 'invite-hash', familyId: 'family-1' },
        { tokenHash: 'invite-hash', familyId: 'family-1' }
      ]
    })),
    /Hash de convite ausente ou duplicado/
  );
});

test('migration rejects malformed or duplicated processed Stripe event IDs', () => {
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({ processedStripeEventIds: ['evt-1', 'evt-1'] })),
    /IDs duplicados/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({ processedStripeEventIds: ['evt-1', 42] as unknown as string[] })),
    /ID inválido/
  );
});


test('migration accepts legacy zero redemption limit as unlimited', () => {
  assert.doesNotThrow(() => validateSnapshotIntegrity(validSnapshot({
    rewards: [{
      id: 'reward-1', familyId: 'family-1', costStars: 20,
      redemptionsCount: 3, redemptionLimit: 0
    }]
  })));
});

test('migration rejects corrupted reward limits and non-finite ledger amounts', () => {
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      rewards: [{
        id: 'reward-1', familyId: 'family-1', costStars: 20,
        redemptionsCount: 3, redemptionLimit: 2
      }]
    })),
    /limite de resgates inconsistente/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      rewards: [{
        id: 'reward-1', familyId: 'family-1', costStars: 0,
        redemptionsCount: 0
      }]
    })),
    /custo em estrelas fora do intervalo/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      transactions: [{ id: 'tx-1', familyId: 'family-1', amount: Number.NaN }]
    })),
    /valor não numérico/
  );
});


test('migration rejects known cross-family child, mission, and reward references', () => {
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      children: [{ id: 'child-2', familyId: 'family-2' }],
      families: [{ id: 'family-1' }, { id: 'family-2' }],
      transactions: [{ id: 'tx-1', familyId: 'family-1', childId: 'child-2', amount: 5 }]
    })),
    /criança de outra família/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      families: [{ id: 'family-1' }, { id: 'family-2' }],
      missions: [{ id: 'mission-2', familyId: 'family-2', childId: 'all' }],
      completions: [{
        id: 'completion-1', familyId: 'family-1', childId: 'missing-legacy-child',
        missionId: 'mission-2'
      }]
    })),
    /missão de outra família/
  );
  assert.throws(
    () => validateSnapshotIntegrity(validSnapshot({
      families: [{ id: 'family-1' }, { id: 'family-2' }],
      rewards: [
        { id: 'reward-2', familyId: 'family-2', costStars: 10, redemptionsCount: 0 },
      ],
      redemptions: [{
        id: 'redemption-1', familyId: 'family-1', rewardId: 'reward-2',
        childId: 'missing-legacy-child'
      }]
    })),
    /recompensa de outra família/
  );
});
