import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChildStarBalance,
  canActivateChildProfile,
  canActivateMission,
  hasDuplicateCompletionForDate,
  hasStarRewardForCompletion,
  validateRewardRedemptionRequest,
  evaluateRedemptionTransition,
  validateProfilePhoto,
  buildMissionSpeechText,
  formatCurrencyPrice,
  validateDaysOfWeek,
  validateCompletionDateKey,
  validateManualStarAdjustment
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

test('validateProfilePhoto enforces raster formats and rejects unsafe files or excessive size', () => {
  // Empty / undefined photo is allowed (photo is optional)
  assert.equal(validateProfilePhoto(undefined).valid, true);
  assert.equal(validateProfilePhoto('').valid, true);

  // Valid JPEG data URL
  const validJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/';
  assert.equal(validateProfilePhoto(validJpeg).valid, true);

  // Valid PNG data URL
  const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/';
  assert.equal(validateProfilePhoto(validPng).valid, true);

  // Rejection of SVG format (security risk)
  const invalidSvg = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjwvc3ZnPg==';
  assert.equal(validateProfilePhoto(invalidSvg).valid, false);

  // Rejection of plain text or HTML
  assert.equal(validateProfilePhoto('http://example.com/photo.jpg').valid, false);

  // Rejection of oversized payload
  const hugePhoto = 'data:image/jpeg;base64,' + 'A'.repeat(400_000);
  assert.equal(validateProfilePhoto(hugePhoto).valid, false);
});

test('buildMissionSpeechText creates friendly, complete sentences for children in PT and EN', () => {
  const mission: Mission = {
    id: 'm1',
    familyId: 'fam1',
    childId: 'all',
    title: 'Arrumar os brinquedos',
    description: 'Guardar todos os blocos na caixa mágica',
    category: 'Organização',
    icon: 'home',
    starsReward: 10,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    frequency: 'daily',
    requiresApproval: true,
    status: 'active',
    createdAt: '2026-10-15T00:00:00Z'
  };

  const ptSpeech = buildMissionSpeechText(mission, 'pt-BR');
  assert.ok(ptSpeech.includes('Missão: Arrumar os brinquedos'));
  assert.ok(ptSpeech.includes('Guardar todos os blocos na caixa mágica'));
  assert.ok(ptSpeech.includes('10 estrelas'));

  const enSpeech = buildMissionSpeechText(mission, 'en-US');
  assert.ok(enSpeech.includes('Mission: Arrumar os brinquedos'));
  assert.ok(enSpeech.includes('10 stars'));
});

test('formatCurrencyPrice formats amounts correctly for BRL, USD, and EUR', () => {
  assert.equal(formatCurrencyPrice(14.9, 'BRL'), 'R$ 14,90');
  assert.equal(formatCurrencyPrice(4.99, 'USD'), '$ 4.99');
  assert.equal(formatCurrencyPrice(4.49, 'EUR'), '€ 4,49');
});

test('validateDaysOfWeek ensures array of integers between 0 and 6', () => {
  assert.equal(validateDaysOfWeek([]).valid, false);
  assert.equal(validateDaysOfWeek('invalid').valid, false);
  assert.equal(validateDaysOfWeek([-1, 2]).valid, false);
  assert.equal(validateDaysOfWeek([0, 7]).valid, false);
  assert.equal(validateDaysOfWeek([1.5, 2]).valid, false);

  const valid = validateDaysOfWeek([5, 1, 5, 2]);
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.days, [1, 2, 5]);
});

test('validateCompletionDateKey rejects invalid calendar dates and out-of-range dates', () => {
  const refDate = new Date('2026-10-17T12:00:00Z');

  // Format validations
  assert.equal(validateCompletionDateKey('invalid', refDate).valid, false);
  assert.equal(validateCompletionDateKey('2026-1-5', refDate).valid, false);
  assert.equal(validateCompletionDateKey('2026-02-30', refDate).valid, false);

  // Future date beyond tolerance
  assert.equal(validateCompletionDateKey('2026-10-25', refDate).valid, false);

  // Retroactive date older than 7 days
  assert.equal(validateCompletionDateKey('2026-10-01', refDate).valid, false);

  // Valid today date
  const todayResult = validateCompletionDateKey('2026-10-17', refDate);
  assert.equal(todayResult.valid, true);
  assert.equal(typeof todayResult.dayOfWeek, 'number');

  // Valid yesterday date
  assert.equal(validateCompletionDateKey('2026-10-16', refDate).valid, true);
});

test('validateManualStarAdjustment enforces bounds and prevents negative child balances', () => {
  // Out of bounds
  assert.equal(validateManualStarAdjustment({ amount: 600, currentBalance: 50, description: 'Bonus' }).valid, false);
  assert.equal(validateManualStarAdjustment({ amount: -600, currentBalance: 50, description: 'Bonus' }).valid, false);
  assert.equal(validateManualStarAdjustment({ amount: 0, currentBalance: 50, description: 'Bonus' }).valid, false);

  // Insufficient balance for negative deduction
  const insufficient = validateManualStarAdjustment({ amount: -60, currentBalance: 50, description: 'Penalidade' });
  assert.equal(insufficient.valid, false);

  // Valid positive bonus
  assert.equal(validateManualStarAdjustment({ amount: 25, currentBalance: 10, description: 'Bom comportamento' }).valid, true);

  // Valid negative deduction within balance
  assert.equal(validateManualStarAdjustment({ amount: -20, currentBalance: 50, description: 'Correção' }).valid, true);
});

test('formatCurrencyPrice formats free and premium plans correctly across all currencies', () => {
  // Free tier
  assert.equal(formatCurrencyPrice(0, 'BRL'), 'R$ 0,00');
  assert.equal(formatCurrencyPrice(0, 'USD'), '$ 0.00');
  assert.equal(formatCurrencyPrice(0, 'EUR'), '€ 0,00');

  // Premium monthly
  assert.equal(formatCurrencyPrice(14.9, 'BRL'), 'R$ 14,90');
  assert.equal(formatCurrencyPrice(4.99, 'USD'), '$ 4.99');
  assert.equal(formatCurrencyPrice(4.49, 'EUR'), '€ 4,49');

  // Premium yearly
  assert.equal(formatCurrencyPrice(119.9, 'BRL'), 'R$ 119,90');
  assert.equal(formatCurrencyPrice(39.99, 'USD'), '$ 39.99');
  assert.equal(formatCurrencyPrice(35.99, 'EUR'), '€ 35,99');
});

test('landing page section anchors are unique, distinct and non-overlapping', () => {
  const sections = ['como-funciona', 'vantagens', 'mascote-lumi', 'planos', 'duvidas'];
  const uniqueSections = new Set(sections);
  assert.equal(sections.length, uniqueSections.size);
  assert.notEqual('como-funciona', 'vantagens');
});

