import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChildStarBalance,
  isValidBirthDate,
  isValidTimeZone,
  isValidDaysOfWeek,
  canActivateChildProfile,
  canActivateMission,
  hasDuplicateCompletionForDate,
  hasStarRewardForCompletion,
  isMissionUnlockedAt,
  isMissionScheduledForToday,
  getMissionDateKey,
  validateRewardRedemptionRequest,
  validateRewardRedemptionLimit,
  evaluateRedemptionTransition,
  validateProfilePhoto,
  buildMissionSpeechText,
  formatCurrencyPrice
} from './rules.ts';
import type { ChildProfile, Mission, MissionCompletion, Reward, StarTransaction } from './types.ts';

const scheduleTestMission = (overrides: Partial<Mission> = {}): Mission => ({
  id: 'schedule-test',
  familyId: 'family-test',
  childId: 'all',
  title: 'Missão de teste',
  category: 'Higiene',
  icon: 'sparkles',
  starsReward: 5,
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  frequency: 'daily',
  requiresApproval: false,
  status: 'active',
  createdAt: '2026-10-16T00:00:00.000Z',
  ...overrides
});

test('day-of-week validation rejects empty, duplicate, and out-of-range selections', () => {
  assert.equal(isValidDaysOfWeek([0, 1, 6]), true);
  assert.equal(isValidDaysOfWeek([0, 0]), false);
  assert.equal(isValidDaysOfWeek([]), false);
  assert.equal(isValidDaysOfWeek([7]), false);
  assert.equal(isValidDaysOfWeek([1, '2']), false);
});


test('timezone validation accepts IANA zones and rejects malformed values', () => {
  assert.equal(isValidTimeZone('America/Sao_Paulo'), true);
  assert.equal(isValidTimeZone('Europe/Lisbon'), true);
  assert.equal(isValidTimeZone('UTC'), true);
  assert.equal(isValidTimeZone(''), false);
  assert.equal(isValidTimeZone('Mars/Olympus_Mons'), false);
  assert.equal(isValidTimeZone(123), false);
});

test('birth date validation rejects impossible dates and future dates', () => {
  const today = new Date('2026-10-16T12:00:00.000Z');
  assert.equal(isValidBirthDate('2020-02-29', today), true);
  assert.equal(isValidBirthDate('2021-02-29', today), false);
  assert.equal(isValidBirthDate('2027-01-01', today), false);
  assert.equal(isValidBirthDate('16/10/2020', today), false);
  assert.equal(isValidBirthDate('', today), false);
});

test('missions without a scheduled time are available all day', () => {
  const mission = scheduleTestMission({ timeZone: 'America/Sao_Paulo' });

  assert.equal(isMissionUnlockedAt(mission, new Date('2026-10-16T02:00:00.000Z')), true);
  assert.equal(isMissionUnlockedAt(mission, new Date('2026-10-16T23:59:00.000Z')), true);
});

test('timed missions remain locked until their scheduled local minute', () => {
  const mission = scheduleTestMission({
    scheduledTime: '08:30',
    timeZone: 'America/Sao_Paulo'
  });

  // 11:29 UTC is 08:29 in São Paulo; the task must remain locked.
  assert.equal(isMissionUnlockedAt(mission, new Date('2026-10-16T11:29:00.000Z')), false);
  // The exact scheduled minute unlocks the task; it remains available afterwards.
  assert.equal(isMissionUnlockedAt(mission, new Date('2026-10-16T11:30:00.000Z')), true);
  assert.equal(isMissionUnlockedAt(mission, new Date('2026-10-16T18:00:00.000Z')), true);
});

test('mission day and completion date are calculated in the configured timezone', () => {
  const now = new Date('2026-10-16T02:00:00.000Z');
  const thursdayMission = scheduleTestMission({
    daysOfWeek: [4],
    timeZone: 'America/Sao_Paulo'
  });

  assert.equal(isMissionScheduledForToday(thursdayMission, now), true);
  assert.equal(getMissionDateKey(thursdayMission, now), '2026-10-15');
  assert.equal(
    isMissionScheduledForToday(
      scheduleTestMission({ daysOfWeek: [5], timeZone: 'America/Sao_Paulo' }),
      now
    ),
    false
  );
});

test('timed missions remain deterministic across daylight-saving transitions', () => {
  const springForwardMission = scheduleTestMission({
    scheduledTime: '02:30',
    timeZone: 'America/New_York'
  });

  // New York jumps from 01:59 to 03:00 on 2026-03-08; a 02:30 task unlocks at the first later local minute.
  assert.equal(isMissionUnlockedAt(springForwardMission, new Date('2026-03-08T06:59:00.000Z')), false);
  assert.equal(isMissionUnlockedAt(springForwardMission, new Date('2026-03-08T07:00:00.000Z')), true);
  assert.equal(getMissionDateKey(springForwardMission, new Date('2026-03-08T07:00:00.000Z')), '2026-03-08');

  const fallBackMission = scheduleTestMission({
    scheduledTime: '01:30',
    timeZone: 'America/New_York'
  });
  assert.equal(isMissionUnlockedAt(fallBackMission, new Date('2026-11-01T05:30:00.000Z')), true);
  assert.equal(isMissionUnlockedAt(fallBackMission, new Date('2026-11-01T06:30:00.000Z')), true);
});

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

  // Pointsy-inspired tenant-isolation invariant: a transaction from another
  // family must never affect this family's balance, even if the child ID matches.
  transactions.push({
    id: 'tx-foreign-family',
    familyId: 'fam2',
    childId: 'c1',
    type: 'mission_reward',
    amount: 999,
    description: 'Transação de outra família',
    createdAt: '2026-10-15T13:00:00Z'
  });

  assert.equal(calculateChildStarBalance(transactions, 'c1', 'fam1'), 20);
  assert.equal(calculateChildStarBalance(transactions, 'c2', 'fam1'), 20);
  assert.equal(calculateChildStarBalance(transactions, 'c3', 'fam1'), 0);
  assert.equal(calculateChildStarBalance(transactions, 'c1', 'fam2'), 999);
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

  // A limited reward stops accepting requests at its cap.
  const cappedReward = { ...reward, redemptionLimit: 2, redemptionsCount: 2 };
  const capped = validateRewardRedemptionRequest({
    reward: cappedReward,
    child,
    familyId: 'fam1',
    currentBalance: 35
  });
  assert.equal(capped.allowed, false);
  assert.match(capped.reason || '', /limite de resgates/i);

  // Invalid persisted values must not generate corrupt ledger transactions.
  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, costStars: Number.NaN },
    child,
    familyId: 'fam1',
    currentBalance: 35
  }).allowed, false);
  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, costStars: 0 },
    child,
    familyId: 'fam1',
    currentBalance: 35
  }).allowed, false);
  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, redemptionLimit: 0 },
    child,
    familyId: 'fam1',
    currentBalance: 35
  }).allowed, true);
  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, redemptionLimit: -1 },
    child,
    familyId: 'fam1',
    currentBalance: 35
  }).allowed, false);
  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, redemptionsCount: -1 },
    child,
    familyId: 'fam1',
    currentBalance: 35
  }).allowed, false);
  assert.equal(validateRewardRedemptionRequest({
    reward,
    child,
    familyId: 'fam1',
    currentBalance: Number.NaN
  }).allowed, false);

  // Ownership checks must reject a child or reward from another family.
  const crossFamily = validateRewardRedemptionRequest({
    reward,
    child: { ...child, familyId: 'other-family' },
    familyId: 'fam1',
    currentBalance: 35
  });
  assert.equal(crossFamily.allowed, false);

  const restrictedReward = validateRewardRedemptionRequest({
    reward: { ...reward, authorizedChildId: 'another-child' },
    child,
    familyId: 'fam1',
    currentBalance: 35
  });
  assert.equal(restrictedReward.allowed, false);
  assert.match(restrictedReward.reason || '', /exclusivamente para outro perfil/i);

  const archivedChild = validateRewardRedemptionRequest({
    reward,
    child: { ...child, status: 'archived' },
    familyId: 'fam1',
    currentBalance: 35
  });
  assert.equal(archivedChild.allowed, false);
  assert.match(archivedChild.reason || '', /arquivados/i);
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


test('reward redemption limits validate optional, bounded, and existing-redemption cases', () => {
  assert.deepEqual(validateRewardRedemptionLimit(undefined, 0), { valid: true, redemptionLimit: undefined });
  assert.deepEqual(validateRewardRedemptionLimit(null, 0), { valid: true, redemptionLimit: undefined });
  assert.deepEqual(validateRewardRedemptionLimit(0, 0), { valid: true, redemptionLimit: undefined });
  assert.deepEqual(validateRewardRedemptionLimit(5, 2), { valid: true, redemptionLimit: 5 });
  assert.equal(validateRewardRedemptionLimit(1, 2).valid, false);
  assert.equal(validateRewardRedemptionLimit(1.5, 0).valid, false);
  assert.equal(validateRewardRedemptionLimit(-1, 0).valid, false);
  assert.equal(validateRewardRedemptionLimit(1001, 0).valid, false);
  assert.equal(validateRewardRedemptionLimit('3', 0).valid, false);
  assert.equal(validateRewardRedemptionLimit(undefined, -1).valid, false);
  assert.equal(validateRewardRedemptionLimit(0, 1.5).valid, false);
});
