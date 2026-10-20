import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChildStreak,
  calculateWeeklyActivity,
  calculateCategoryBreakdown,
  evaluateChildBadges,
  formatDateKey
} from './insights.ts';
import { PLAN_CONFIGS } from './types.ts';
import type { ChildProfile, FamilySnapshot, Mission, MissionCompletion } from './types.ts';

describe('Rotina Mágica — Insights, Sequências e Conquistas', () => {
  const refDate = new Date(2026, 9, 20); // 2026-10-20
  const todayKey = formatDateKey(refDate);

  const yesterday = new Date(refDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterday);

  const twoDaysAgo = new Date(refDate);
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
  const twoDaysAgoKey = formatDateKey(twoDaysAgo);

  test('calculateChildStreak: calcula streak de 3 dias consecutivos corretamente', () => {
    const completions: MissionCompletion[] = [
      { id: 'c1', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: twoDaysAgoKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-18T10:00:00Z' },
      { id: 'c2', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: yesterdayKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-19T10:00:00Z' },
      { id: 'c3', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: todayKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-20T10:00:00Z' }
    ];

    const streak = calculateChildStreak('ch1', completions, refDate);
    assert.equal(streak.currentStreakDays, 3);
    assert.equal(streak.longestStreakDays, 3);
    assert.equal(streak.isActiveToday, true);
  });

  test('calculateChildStreak: mantém streak ativo se cumpriu ontem e ainda não hoje', () => {
    const completions: MissionCompletion[] = [
      { id: 'c1', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: twoDaysAgoKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-18T10:00:00Z' },
      { id: 'c2', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: yesterdayKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-19T10:00:00Z' }
    ];

    const streak = calculateChildStreak('ch1', completions, refDate);
    assert.equal(streak.currentStreakDays, 2);
    assert.equal(streak.isActiveToday, false);
  });

  test('calculateChildStreak: zera streak se passou mais de 1 dia sem atividade', () => {
    const completions: MissionCompletion[] = [
      { id: 'c1', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: twoDaysAgoKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-18T10:00:00Z' }
    ];

    const streak = calculateChildStreak('ch1', completions, refDate);
    assert.equal(streak.currentStreakDays, 0);
    assert.equal(streak.longestStreakDays, 1);
    assert.equal(streak.isActiveToday, false);
  });

  test('calculateWeeklyActivity: retorna 7 dias com porcentagens válidas', () => {
    const missions: Mission[] = [
      {
        id: 'm1',
        familyId: 'f1',
        childId: 'all',
        title: 'Escovar dentes',
        icon: 'sparkles',
        category: 'Higiene',
        starsReward: 5,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        frequency: 'daily',
        requiresApproval: false,
        status: 'active',
        createdAt: '2026-10-01'
      }
    ];

    const completions: MissionCompletion[] = [
      { id: 'c1', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: todayKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-20' }
    ];

    const activity = calculateWeeklyActivity('ch1', missions, completions, 'pt-BR', refDate);
    assert.equal(activity.length, 7);
    const todayAct = activity.find((a) => a.dateKey === todayKey);
    assert.ok(todayAct);
    assert.equal(todayAct.completedCount, 1);
    assert.equal(todayAct.ratePercentage, 100);
  });

  test('evaluateChildBadges: desbloqueia conquistas com base no progresso real', () => {
    const child: ChildProfile = {
      id: 'ch1',
      familyId: 'f1',
      name: 'Bia',
      avatarId: 'rabbit',
      themeColor: 'rose',
      status: 'active',
      createdAt: '2026-10-01',
      lumiCustomization: {
        equippedScenery: 'cozy_room',
        equippedHead: 'party_hat',
        unlockedItems: ['cozy_room', 'party_hat']
      }
    };

    const mockSnapshot: FamilySnapshot = {
      family: { id: 'f1', familyName: 'Família Silva', guardianName: 'Mãe', email: 'silva@exemplo.com', planTier: 'free', stripeSubscriptionStatus: 'inactive', createdAt: '2026-10-01' },
      planConfig: PLAN_CONFIGS.free,
      stripeConfigured: false,
      children: [child],
      missions: [
        { id: 'm1', familyId: 'f1', childId: 'ch1', title: 'Banho', icon: 'sparkles', category: 'Higiene', starsReward: 5, daysOfWeek: [0, 1, 2, 3, 4, 5, 6], frequency: 'daily', requiresApproval: false, status: 'active', createdAt: '2026-10-01' }
      ],
      completions: [
        { id: 'c1', missionId: 'm1', childId: 'ch1', familyId: 'f1', dateKey: todayKey, status: 'approved', starsAwarded: 5, completedAt: '2026-10-20' }
      ],
      transactions: [
        { id: 't1', familyId: 'f1', childId: 'ch1', type: 'mission_reward', amount: 10, description: 'Missão', createdAt: '2026-10-20' }
      ],
      rewards: [],
      redemptions: []
    };

    const badges = evaluateChildBadges(child, mockSnapshot, refDate);
    const firstStep = badges.find((b) => b.id === 'badge_first_step');
    assert.ok(firstStep?.unlocked, 'Primeiro passo deve estar desbloqueado');

    const lumiFashion = badges.find((b) => b.id === 'badge_lumi_fashion');
    assert.ok(lumiFashion?.unlocked, 'Estilo mágico deve estar desbloqueado pelo chapéu');

    const weekBadge = badges.find((b) => b.id === 'badge_streak_7');
    assert.equal(weekBadge?.unlocked, false, 'Semana de 7 dias não deve estar desbloqueada');
  });
});
