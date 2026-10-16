import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChildStarBalance,
  canActivateChildProfile,
  canActivateMission,
  evaluateRedemptionTransition,
  filterMissionsForChildAndDate,
  hasDuplicateCompletionForDate,
  isValidCalendarDateKey,
  validateRewardRedemptionRequest
} from './rules.ts';
import type {
  ChildProfile,
  Mission,
  MissionCompletion,
  Reward,
  StarTransaction
} from './types.ts';

test('calculateChildStarBalance calcula saldo exato por criança e família sem permitir saldo negativo', () => {
  const transactions: StarTransaction[] = [
    {
      id: 'tx-1',
      familyId: 'fam-1',
      childId: 'child-1',
      type: 'mission_reward',
      amount: 15,
      description: 'Missão concluída',
      referenceId: 'comp-1',
      createdAt: '2026-10-15T10:00:00Z'
    },
    {
      id: 'tx-2',
      familyId: 'fam-1',
      childId: 'child-1',
      type: 'reward_redemption',
      amount: -5,
      description: 'Resgate de recompensa',
      referenceId: 'red-1',
      createdAt: '2026-10-15T11:00:00Z'
    },
    {
      id: 'tx-3',
      familyId: 'fam-2', // outra família!
      childId: 'child-1',
      type: 'mission_reward',
      amount: 100,
      description: 'Outra família',
      referenceId: 'comp-99',
      createdAt: '2026-10-15T11:00:00Z'
    }
  ];

  assert.equal(calculateChildStarBalance(transactions, 'child-1', 'fam-1'), 10);
  assert.equal(calculateChildStarBalance(transactions, 'child-1', 'fam-2'), 100);
  assert.equal(calculateChildStarBalance(transactions, 'child-inexistente', 'fam-1'), 0);

  // Dados corrompidos não devem contaminar o saldo com NaN ou infinito.
  const malformedTransactions = [
    ...transactions,
    { ...transactions[0], id: 'tx-nan', amount: Number.NaN },
    { ...transactions[0], id: 'tx-infinity', amount: Number.POSITIVE_INFINITY }
  ] as StarTransaction[];
  assert.equal(calculateChildStarBalance(malformedTransactions, 'child-1', 'fam-1'), 10);
  assert.equal(calculateChildStarBalance([...transactions, { ...transactions[0], id: 'tx-fraction', amount: 0.5 }], 'child-1', 'fam-1'), 10);
  assert.equal(calculateChildStarBalance([
    { ...transactions[0], id: 'tx-huge-a', amount: Number.MAX_SAFE_INTEGER },
    { ...transactions[0], id: 'tx-huge-b', amount: Number.MAX_SAFE_INTEGER }
  ], 'child-1', 'fam-1'), 0);
});

test('hasDuplicateCompletionForDate impede estrelas duplicadas na mesma data e permite reenvio após rejeição', () => {
  const completions: MissionCompletion[] = [
    {
      id: 'c-1',
      familyId: 'fam-1',
      missionId: 'm-1',
      childId: 'child-1',
      dateKey: '2026-10-15',
      status: 'approved',
      starsAwarded: 5,
      completedAt: '2026-10-15T08:00:00Z'
    },
    {
      id: 'c-2',
      familyId: 'fam-1',
      missionId: 'm-2',
      childId: 'child-1',
      dateKey: '2026-10-15',
      status: 'rejected',
      starsAwarded: 0,
      completedAt: '2026-10-15T09:00:00Z'
    }
  ];

  assert.equal(hasDuplicateCompletionForDate(completions, 'm-1', 'child-1', '2026-10-15'), true);
  assert.equal(hasDuplicateCompletionForDate(completions, 'm-1', 'child-1', '2026-10-16'), false);
  assert.equal(hasDuplicateCompletionForDate(completions, 'm-2', 'child-1', '2026-10-15'), false);
});

test('canActivateChildProfile respeita limite de 1 perfil ativo no plano gratuito e permite arquivados', () => {
  const children: ChildProfile[] = [
    {
      id: 'ch-1',
      familyId: 'fam-1',
      name: 'Leo',
      avatarId: 'fox',
      themeColor: 'amber',
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z'
    },
    {
      id: 'ch-2',
      familyId: 'fam-1',
      name: 'Bia',
      avatarId: 'owl',
      themeColor: 'sky',
      status: 'archived',
      createdAt: '2026-10-01T00:00:00Z'
    }
  ];

  const freeCheck = canActivateChildProfile(children, 'fam-1', 'free');
  assert.equal(freeCheck.allowed, false);
  assert.equal(freeCheck.currentCount, 1);
  assert.equal(freeCheck.maxAllowed, 1);

  const editSelfCheck = canActivateChildProfile(children, 'fam-1', 'free', 'ch-1');
  assert.equal(editSelfCheck.allowed, true);

  const premiumCheck = canActivateChildProfile(children, 'fam-1', 'premium');
  assert.equal(premiumCheck.allowed, true);
});

test('canActivateMission bloqueia a 11ª missão ativa no plano gratuito', () => {
  const missions: Mission[] = Array.from({ length: 10 }, (_, idx) => ({
    id: `m-${idx + 1}`,
    familyId: 'fam-1',
    childId: 'all',
    title: `Missão ${idx + 1}`,
    description: 'Teste',
    category: 'Higiene',
    icon: 'sparkles',
    starsReward: 5,
    daysOfWeek: ['seg', 'ter', 'qua', 'qui', 'sex'],
    frequency: 'daily',
    requiresApproval: false,
    status: 'active',
    createdAt: '2026-10-01T00:00:00Z'
  }));

  const check11th = canActivateMission(missions, 'fam-1', 'free');
  assert.equal(check11th.allowed, false);
  assert.equal(check11th.currentCount, 10);
  assert.equal(check11th.maxAllowed, 10);

  const checkPremium = canActivateMission(missions, 'fam-1', 'premium');
  assert.equal(checkPremium.allowed, true);
});

test('validateRewardRedemptionRequest impede saldo negativo, outra família ou perfil não autorizado', () => {
  const child: ChildProfile = {
    id: 'ch-1',
    familyId: 'fam-1',
    name: 'Leo',
    avatarId: 'fox',
    themeColor: 'amber',
    status: 'active',
    createdAt: '2026-10-01T00:00:00Z'
  };

  const reward: Reward = {
    id: 'rw-1',
    familyId: 'fam-1',
    authorizedChildId: 'all',
    title: 'Passeio no Parque',
    description: 'Escolher a brincadeira de domingo',
    icon: 'trophy',
    costStars: 30,
    available: true,
    redemptionLimit: 2,
    redemptionsCount: 1,
    createdAt: '2026-10-01T00:00:00Z'
  };

  const lowBalance = validateRewardRedemptionRequest({
    reward,
    child,
    familyId: 'fam-1',
    currentBalance: 25
  });
  assert.equal(lowBalance.allowed, false);

  const okBalance = validateRewardRedemptionRequest({
    reward,
    child,
    familyId: 'fam-1',
    currentBalance: 30
  });
  assert.equal(okBalance.allowed, true);

  const wrongFamily = validateRewardRedemptionRequest({
    reward,
    child,
    familyId: 'fam-2',
    currentBalance: 100
  });
  assert.equal(wrongFamily.allowed, false);

  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, redemptionsCount: Number.NaN }, child, familyId: 'fam-1', currentBalance: 100
  }).allowed, false);
  assert.equal(validateRewardRedemptionRequest({
    reward: { ...reward, redemptionLimit: Number.POSITIVE_INFINITY }, child, familyId: 'fam-1', currentBalance: 100
  }).allowed, false);

  // Dados numéricos inválidos nunca podem autorizar um débito de estrelas.
  for (const invalidCost of [Number.NaN, Number.POSITIVE_INFINITY, 0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const result = validateRewardRedemptionRequest({
      reward: { ...reward, costStars: invalidCost },
      child,
      familyId: 'fam-1',
      currentBalance: Number.MAX_SAFE_INTEGER
    });
    assert.equal(result.allowed, false, `costStars=${invalidCost} should be rejected`);
  }

  for (const invalidBalance of [Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    const result = validateRewardRedemptionRequest({
      reward,
      child,
      familyId: 'fam-1',
      currentBalance: invalidBalance
    });
    assert.equal(result.allowed, false, `currentBalance=${invalidBalance} should be rejected`);
  }
});

test('evaluateRedemptionTransition estorna estrelas apenas ao recusar ou cancelar resgate pendente/aprovado', () => {
  const approve = evaluateRedemptionTransition('requested', 'approved');
  assert.equal(approve.valid, true);
  assert.equal(approve.shouldRefundStars, false);

  const reject = evaluateRedemptionTransition('requested', 'rejected');
  assert.equal(reject.valid, true);
  assert.equal(reject.shouldRefundStars, true);

  const cancelAfterApprove = evaluateRedemptionTransition('approved', 'canceled');
  assert.equal(cancelAfterApprove.valid, true);
  assert.equal(cancelAfterApprove.shouldRefundStars, true);

  const doubleCancel = evaluateRedemptionTransition('canceled', 'rejected');
  assert.equal(doubleCancel.valid, false);
  assert.equal(doubleCancel.shouldRefundStars, false);
});

test('filterMissionsForChildAndDate retorna apenas missões ativas do dia da semana correto', () => {
  const missions: Mission[] = [
    {
      id: 'm-qui',
      familyId: 'fam-1',
      childId: 'ch-1',
      title: 'Arrumar mochila',
      description: 'Quinta-feira',
      category: 'Escola e estudos',
      icon: 'book',
      starsReward: 5,
      daysOfWeek: ['qui'],
      scheduledTime: '08:00',
      frequency: 'daily',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z'
    },
    {
      id: 'm-dom',
      familyId: 'fam-1',
      childId: 'ch-1',
      title: 'Separar brinquedos',
      description: 'Domingo',
      category: 'Organização',
      icon: 'sparkles',
      starsReward: 5,
      daysOfWeek: ['dom'],
      scheduledTime: '10:00',
      frequency: 'weekly',
      requiresApproval: false,
      status: 'active',
      createdAt: '2026-10-01T00:00:00Z'
    }
  ];

  const thursdayMissions = filterMissionsForChildAndDate(missions, 'ch-1', '2026-10-15');
  assert.equal(thursdayMissions.length, 1);
  assert.equal(thursdayMissions[0].id, 'm-qui');
});

test('isValidCalendarDateKey aceita datas reais e rejeita formatos ou datas impossíveis', () => {
  assert.equal(isValidCalendarDateKey('2024-02-29'), true);
  assert.equal(isValidCalendarDateKey('2026-10-16'), true);
  assert.equal(isValidCalendarDateKey('2025-02-29'), false);
  assert.equal(isValidCalendarDateKey('2026-13-01'), false);
  assert.equal(isValidCalendarDateKey('2026-04-31'), false);
  assert.equal(isValidCalendarDateKey('16/10/2026'), false);
  assert.equal(isValidCalendarDateKey('2026-1-01'), false);
  assert.equal(isValidCalendarDateKey(''), false);
  assert.equal(isValidCalendarDateKey(null as unknown as string), false);
  assert.equal(isValidCalendarDateKey(20261016 as unknown as string), false);
});
