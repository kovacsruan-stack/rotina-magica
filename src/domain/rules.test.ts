import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChildStarBalance,
  canActivateChildProfile,
  canActivateMission,
  hasDuplicateCompletionForDate,
  hasStarRewardForCompletion,
  validateRewardRedemptionRequest,
  evaluateRedemptionTransition
} from './rules.ts';
import type { ChildProfile, Mission, MissionCompletion, Reward, StarTransaction } from './types.ts';

test('calculateChildStarBalance computes accurate star sums and debits', () => {
  const transactions: StarTransaction[] = [
    {
      id: 'tx1',
      familyId: 'fam1',
      childId: 'c1',
      type: 'mission_reward',
      amount: 10,
      description: 'Missão 1',
      createdAt: '2026-10-15T10:00:00Z'
    },
    {
      id: 'tx2',
      familyId: 'fam1',
      childId: 'c1',
      type: 'mission_reward',
      amount: 15,
      description: 'Missão 2',
      createdAt: '2026-10-15T11:00:00Z'
    },
    {
      id: 'tx3',
      familyId: 'fam1',
      childId: 'c1',
      type: 'reward_redemption',
      amount: -5,
      description: 'Resgate',
      createdAt: '2026-10-15T12:00:00Z'
    },
    {
      id: 'tx4',
      familyId: 'fam1',
      childId: 'c2',
      type: 'mission_reward',
      amount: 20,
      description: 'Missão outro filho',
      createdAt: '2026-10-15T10:00:00Z'
    }
  ];

  assert.equal(calculateChildStarBalance(transactions, 'c1', 'fam1'), 20);
  assert.equal(calculateChildStarBalance(transactions, 'c2', 'fam1'), 20);
  assert.equal(calculateChildStarBalance(transactions, 'c3', 'fam1'), 0);
});

test('canActivateChildProfile enforces plan limit on free and premium tiers', () => {
  const children: ChildProfile[] = [
    {
      id: 'c1',
      familyId: 'fam1',
      name: 'Tim',
      avatarId: 'fox',
      themeColor: 'amber',
      status: 'active',
      createdAt: '2026-10-15T00:00:00Z'
    }
  ];

  // Free tier has max 1 active child
  const checkFree = canActivateChildProfile(children, 'fam1', 'free');
  assert.equal(checkFree.allowed, false);

  // Updating existing active child should be allowed
  const checkUpdate = canActivateChildProfile(children, 'fam1', 'free', 'c1');
  assert.equal(checkUpdate.allowed, true);

  // Premium tier allows up to 10
  const checkPremium = canActivateChildProfile(children, 'fam1', 'premium');
  assert.equal(checkPremium.allowed, true);
});

test('canActivateMission enforces mission limits by plan', () => {
  const missions: Mission[] = Array.from({ length: 10 }, (_, i) => ({
    id: `m${i}`,
    familyId: 'fam1',
    childId: 'all',
    title: `Missão ${i}`,
    category: 'Higiene',
    icon: 'sparkles',
    starsReward: 5,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    frequency: 'daily',
    requiresApproval: false,
    status: 'active',
    createdAt: '2026-10-15T00:00:00Z'
  }));

  const checkFree = canActivateMission(missions, 'fam1', 'free');
  assert.equal(checkFree.allowed, false);

  const checkPremium = canActivateMission(missions, 'fam1', 'premium');
  assert.equal(checkPremium.allowed, true);
});

test('hasDuplicateCompletionForDate prevents multiple rewards for the same day', () => {
  const completions: MissionCompletion[] = [
    {
      id: 'comp1',
      familyId: 'fam1',
      missionId: 'm1',
      childId: 'c1',
      dateKey: '2026-10-15',
      status: 'approved',
      starsAwarded: 5,
      completedAt: '2026-10-15T08:00:00Z'
    }
  ];

  assert.equal(hasDuplicateCompletionForDate(completions, 'm1', 'c1', '2026-10-15'), true);
  assert.equal(hasDuplicateCompletionForDate(completions, 'm1', 'c1', '2026-10-16'), false);
  assert.equal(hasDuplicateCompletionForDate(completions, 'm1', 'c2', '2026-10-15'), false);
});

test('validateRewardRedemptionRequest verifies sufficient stars and eligibility', () => {
  const reward: Reward = {
    id: 'r1',
    familyId: 'fam1',
    authorizedChildId: 'all',
    title: 'Cinema',
    icon: 'film',
    costStars: 30,
    available: true,
    redemptionsCount: 0,
    createdAt: '2026-10-15T00:00:00Z'
  };

  const child: ChildProfile = {
    id: 'c1',
    familyId: 'fam1',
    name: 'Tim',
    avatarId: 'fox',
    themeColor: 'amber',
    status: 'active',
    createdAt: '2026-10-15T00:00:00Z'
  };

  // Not enough stars
  const failBalance = validateRewardRedemptionRequest({
    reward,
    child,
    familyId: 'fam1',
    currentBalance: 20
  });
  assert.equal(failBalance.allowed, false);

  // Enough stars
  const pass = validateRewardRedemptionRequest({
    reward,
    child,
    familyId: 'fam1',
    currentBalance: 35
  });
  assert.equal(pass.allowed, true);
});

test('evaluateRedemptionTransition handles state transitions and star refunds', () => {
  const toApprove = evaluateRedemptionTransition('requested', 'approved');
  assert.equal(toApprove.valid, true);

  const toReject = evaluateRedemptionTransition('requested', 'rejected');
  assert.equal(toReject.valid, true);
  assert.equal(toReject.shouldRefundStars, true);

  const invalid = evaluateRedemptionTransition('delivered', 'cancelled');
  assert.equal(invalid.valid, false);
});

test('hasStarRewardForCompletion prevents duplicate transactions for single completion', () => {
  const transactions: StarTransaction[] = [
    {
      id: 'tx1',
      familyId: 'fam1',
      childId: 'c1',
      type: 'mission_reward',
      amount: 10,
      description: 'Missão concluída',
      referenceId: 'comp-100',
      createdAt: '2026-10-15T10:00:00Z'
    }
  ];

  assert.equal(hasStarRewardForCompletion(transactions, 'comp-100'), true);
  assert.equal(hasStarRewardForCompletion(transactions, 'comp-200'), false);
});
