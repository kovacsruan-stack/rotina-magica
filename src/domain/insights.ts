/**
 * Módulo de Estatísticas, Hábitos, Sequências (Streaks) e Conquistas
 * Funções puras e determinísticas para cálculo de consistência e mérito infantil.
 */

import type {
  ChildProfile,
  FamilySnapshot,
  Mission,
  MissionCategory,
  MissionCompletion,
  StarTransaction
} from './types.ts';
import { MISSION_CATEGORIES } from './types.ts';

export interface ChildStreak {
  currentStreakDays: number;
  longestStreakDays: number;
  lastActiveDateKey?: string;
  isActiveToday: boolean;
}

export interface CategoryBreakdown {
  category: MissionCategory;
  completedCount: number;
  totalScheduledCount: number;
  percentage: number;
}

export interface DayActivity {
  dateKey: string; // YYYY-MM-DD
  dayLabel: string; // 'Seg', 'Ter', etc.
  completedCount: number;
  totalMissions: number;
  ratePercentage: number;
}

export interface HabitBadge {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  category: 'streak' | 'volume' | 'category' | 'shop' | 'reward';
  unlocked: boolean;
  unlockedAt?: string;
  progress: number; // 0 to 100
  currentValue: number;
  targetValue: number;
}

/**
 * Converte data para string YYYY-MM-DD
 */
export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Obtém os últimos N dias em formato YYYY-MM-DD ordenados cronologicamente
 */
export function getLastNDays(n: number, referenceDate: Date = new Date()): string[] {
  const dates: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    dates.push(formatDateKey(d));
  }
  return dates;
}

/**
 * Calcula a sequência (streak) de dias consecutivos em que a criança concluiu ao menos uma missão.
 */
export function calculateChildStreak(
  childId: string,
  completions: MissionCompletion[],
  referenceDate: Date = new Date()
): ChildStreak {
  const validCompletions = completions.filter(
    (c) => c.childId === childId && (c.status === 'approved' || c.status === 'completed')
  );

  const activeDates = new Set<string>();
  for (const c of validCompletions) {
    activeDates.add(c.dateKey);
  }

  const todayKey = formatDateKey(referenceDate);
  const yesterday = new Date(referenceDate);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = formatDateKey(yesterday);

  const isActiveToday = activeDates.has(todayKey);

  // Se cumpriu hoje, a contagem começa hoje; senão, se cumpriu ontem, a contagem começa ontem.
  let currentStreak = 0;
  let checkDate = new Date(referenceDate);

  if (!isActiveToday && !activeDates.has(yesterdayKey)) {
    currentStreak = 0;
  } else {
    if (!isActiveToday) {
      checkDate = yesterday;
    }

    while (true) {
      const key = formatDateKey(checkDate);
      if (activeDates.has(key)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  // Calcular o maior streak histórico
  const sortedDates = Array.from(activeDates).sort();
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDate: Date | null = null;

  for (const dateStr of sortedDates) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const currentDate = new Date(y, m - 1, d);

    if (!prevDate) {
      runningStreak = 1;
    } else {
      const diffDays = Math.round((currentDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        runningStreak++;
      } else if (diffDays > 1) {
        runningStreak = 1;
      }
    }
    prevDate = currentDate;
    if (runningStreak > longestStreak) {
      longestStreak = runningStreak;
    }
  }

  return {
    currentStreakDays: currentStreak,
    longestStreakDays: Math.max(longestStreak, currentStreak),
    lastActiveDateKey: sortedDates[sortedDates.length - 1],
    isActiveToday
  };
}

/**
 * Calcula a taxa de conclusão dos últimos 7 dias para um perfil infantil
 */
export function calculateWeeklyActivity(
  childId: string,
  missions: Mission[],
  completions: MissionCompletion[],
  lang: 'pt-BR' | 'en-US' = 'pt-BR',
  referenceDate: Date = new Date()
): DayActivity[] {
  const childMissions = missions.filter(
    (m) => m.status === 'active' && (m.childId === 'all' || m.childId === childId)
  );
  const last7Days = getLastNDays(7, referenceDate);
  const dayLabelsPt = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const dayLabelsEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const labels = lang === 'en-US' ? dayLabelsEn : dayLabelsPt;

  return last7Days.map((dateKey) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dayDate = new Date(y, m - 1, d);
    const dayOfWeek = dayDate.getDay();

    const scheduledMissions = childMissions.filter((mis) => mis.daysOfWeek.includes(dayOfWeek as any));
    const completedOnDay = completions.filter(
      (c) =>
        c.childId === childId &&
        c.dateKey === dateKey &&
        (c.status === 'approved' || c.status === 'completed')
    );

    const totalMissions = Math.max(scheduledMissions.length, completedOnDay.length);
    const completedCount = completedOnDay.length;
    const ratePercentage = totalMissions > 0 ? Math.min(100, Math.round((completedCount / totalMissions) * 100)) : 0;

    return {
      dateKey,
      dayLabel: labels[dayOfWeek],
      completedCount,
      totalMissions,
      ratePercentage
    };
  });
}

/**
 * Calcula distribuição por categorias de missões nos últimos 30 dias
 */
export function calculateCategoryBreakdown(
  childId: string,
  missions: Mission[],
  completions: MissionCompletion[]
): CategoryBreakdown[] {
  const missionMap = new Map<string, Mission>();
  for (const m of missions) {
    missionMap.set(m.id, m);
  }

  const validCompletions = completions.filter(
    (c) => c.childId === childId && (c.status === 'approved' || c.status === 'completed')
  );

  const categoryCounts: Record<MissionCategory, number> = {
    Higiene: 0,
    Alimentação: 0,
    Estudos: 0,
    Organização: 0,
    Autonomia: 0,
    Saúde: 0,
    Convivência: 0
  };

  for (const c of validCompletions) {
    const mission = missionMap.get(c.missionId);
    if (mission && categoryCounts[mission.category] !== undefined) {
      categoryCounts[mission.category]++;
    }
  }

  const totalCompleted = validCompletions.length;

  return MISSION_CATEGORIES.map((cat) => {
    const count = categoryCounts[cat] || 0;
    const percentage = totalCompleted > 0 ? Math.round((count / totalCompleted) * 100) : 0;
    return {
      category: cat,
      completedCount: count,
      totalScheduledCount: totalCompleted,
      percentage
    };
  });
}

/**
 * Catálogo e avaliação de medalhas / conquistas (Badges) da criança
 */
export function evaluateChildBadges(
  child: ChildProfile,
  snapshot: FamilySnapshot,
  referenceDate: Date = new Date()
): HabitBadge[] {
  const childId = child.id;
  const childCompletions = snapshot.completions.filter(
    (c) => c.childId === childId && (c.status === 'approved' || c.status === 'completed')
  );
  const childTx = snapshot.transactions.filter((tx) => tx.childId === childId);
  const streak = calculateChildStreak(childId, snapshot.completions, referenceDate);

  const totalCompletions = childCompletions.length;
  const totalStarsEarned = childTx
    .filter((tx) => tx.amount > 0)
    .reduce((sum, tx) => sum + tx.amount, 0);

  const missionMap = new Map<string, Mission>();
  for (const m of snapshot.missions) {
    missionMap.set(m.id, m);
  }

  const hygieneCount = childCompletions.filter((c) => missionMap.get(c.missionId)?.category === 'Higiene').length;
  const studyCount = childCompletions.filter((c) => missionMap.get(c.missionId)?.category === 'Estudos').length;
  const orgCount = childCompletions.filter((c) => missionMap.get(c.missionId)?.category === 'Organização').length;

  const unlockedLumiItems = (child.lumiCustomization?.unlockedItems || []).filter((id) => id !== 'cozy_room').length;
  const redemptionsCount = snapshot.redemptions.filter(
    (r) => r.childId === childId && (r.status === 'approved' || r.status === 'delivered')
  ).length;

  const badgesList: Array<{
    id: string;
    title: string;
    titleEn: string;
    description: string;
    descriptionEn: string;
    icon: string;
    category: HabitBadge['category'];
    currentValue: number;
    targetValue: number;
  }> = [
    {
      id: 'badge_first_step',
      title: 'Primeiro Passo Mágico',
      titleEn: 'First Magic Step',
      description: 'Concluiu a primeira missão com a Lumi!',
      descriptionEn: 'Completed the very first routine mission with Lumi!',
      icon: '🌱',
      category: 'volume',
      currentValue: totalCompletions,
      targetValue: 1
    },
    {
      id: 'badge_streak_3',
      title: 'Fogo Mágico (3 Dias)',
      titleEn: 'Magic Flame (3 Days)',
      description: '3 dias seguidos cumprindo seus hábitos com determinação.',
      descriptionEn: '3 days in a row completing healthy habits with focus.',
      icon: '🔥',
      category: 'streak',
      currentValue: streak.longestStreakDays,
      targetValue: 3
    },
    {
      id: 'badge_streak_7',
      title: 'Semana Dourada (7 Dias)',
      titleEn: 'Golden Week (7 Days)',
      description: 'Uma semana inteira de hábitos cumpridos sem falhar!',
      descriptionEn: 'A full week of steady habits without missing a day!',
      icon: '⭐',
      category: 'streak',
      currentValue: streak.longestStreakDays,
      targetValue: 7
    },
    {
      id: 'badge_hygiene_master',
      title: 'Guardião do Sorriso',
      titleEn: 'Smile Guardian',
      description: 'Completou 5 missões de higiene pessoal com capricho.',
      descriptionEn: 'Completed 5 personal hygiene missions with care.',
      icon: '🪥',
      category: 'category',
      currentValue: hygieneCount,
      targetValue: 5
    },
    {
      id: 'badge_study_master',
      title: 'Explorador da Sabedoria',
      titleEn: 'Wisdom Explorer',
      description: 'Completou 5 missões de estudo e leitura com foco.',
      descriptionEn: 'Completed 5 study and reading missions with focus.',
      icon: '📚',
      category: 'category',
      currentValue: studyCount,
      targetValue: 5
    },
    {
      id: 'badge_org_master',
      title: 'Mestre da Arrumação',
      titleEn: 'Tidiness Champion',
      description: 'Completou 5 missões de organização da caminha ou brinquedos.',
      descriptionEn: 'Completed 5 room or toy tidiness missions.',
      icon: '🧸',
      category: 'category',
      currentValue: orgCount,
      targetValue: 5
    },
    {
      id: 'badge_star_collector',
      title: 'Cofre das Galáxias',
      titleEn: 'Galaxy Vault',
      description: 'Acumulou um total de 50 estrelas com esforço merecido.',
      descriptionEn: 'Accumulated 50 stars through well-deserved effort.',
      icon: '🌟',
      category: 'volume',
      currentValue: totalStarsEarned,
      targetValue: 50
    },
    {
      id: 'badge_lumi_fashion',
      title: 'Estilo Mágico',
      titleEn: 'Magic Stylist',
      description: 'Desbloqueou ao menos 1 acessório ou cenário na loja da Lumi!',
      descriptionEn: 'Unlocked at least 1 accessory or scenery in Lumi shop!',
      icon: '🎩',
      category: 'shop',
      currentValue: unlockedLumiItems,
      targetValue: 1
    },
    {
      id: 'badge_reward_celebration',
      title: 'Momento Especial',
      titleEn: 'Special Moment',
      description: 'Realizou o resgate da sua primeira grande recompensa em família.',
      descriptionEn: 'Redeemed your first real reward celebration with parents.',
      icon: '🎉',
      category: 'reward',
      currentValue: redemptionsCount,
      targetValue: 1
    }
  ];

  return badgesList.map((b) => {
    const unlocked = b.currentValue >= b.targetValue;
    const progress = Math.min(100, Math.round((b.currentValue / b.targetValue) * 100));
    return {
      ...b,
      unlocked,
      progress
    };
  });
}
