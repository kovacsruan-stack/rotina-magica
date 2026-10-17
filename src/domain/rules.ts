import type {
  ChildProfile,
  DayOfWeek,
  Mission,
  MissionCompletion,
  RedemptionStatus,
  Reward,
  StarTransaction,
  SupportedCurrency
} from './types.ts';
import { PLAN_CONFIGS } from './types.ts';

export function isValidDaysOfWeek(value: unknown): value is DayOfWeek[] {
  return Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= 7 &&
    value.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) &&
    new Set(value).size === value.length;
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function isValidBirthDate(value: unknown, today = new Date()): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
  return value <= today.toISOString().slice(0, 10);
}

export interface MissionLocalContext {
  dateKey: string;
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  minutesSinceMidnight: number;
}

/**
 * Interprets a moment in the timezone used when the family configured a mission.
 * Legacy missions without a timezone safely fall back to the runtime's local timezone.
 */
export function getMissionLocalContext(
  mission: Pick<Mission, 'timeZone'>,
  at: Date = new Date()
): MissionLocalContext {
  const formatWithTimeZone = (timeZone: string): MissionLocalContext => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(at);
    const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
      parts.find((part) => part.type === type)?.value ?? '';
    const year = Number(getPart('year'));
    const month = Number(getPart('month'));
    const day = Number(getPart('day'));
    const hour = Number(getPart('hour'));
    const minute = Number(getPart('minute'));

    if (![year, month, day, hour, minute].every(Number.isFinite)) {
      throw new Error('Não foi possível calcular o horário local da missão.');
    }

    return {
      dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      dayOfWeek: new Date(Date.UTC(year, month - 1, day)).getUTCDay() as MissionLocalContext['dayOfWeek'],
      minutesSinceMidnight: hour * 60 + minute
    };
  };

  if (mission.timeZone) {
    try {
      return formatWithTimeZone(mission.timeZone);
    } catch {
      // Invalid/missing legacy timezone: use the local time as a resilient fallback.
    }
  }

  const year = at.getFullYear();
  const month = at.getMonth() + 1;
  const day = at.getDate();

  return {
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    dayOfWeek: at.getDay() as MissionLocalContext['dayOfWeek'],
    minutesSinceMidnight: at.getHours() * 60 + at.getMinutes()
  };
}

/** Returns true when the mission is configured for the current local day. */
export function isMissionScheduledForToday(mission: Mission, at: Date = new Date()): boolean {
  return Array.isArray(mission.daysOfWeek) &&
    mission.daysOfWeek.includes(getMissionLocalContext(mission, at).dayOfWeek);
}

/**
 * Missions without a specific time are available all day.
 * Timed missions unlock at the scheduled minute and remain available for the rest of that day.
 */
export function isMissionUnlockedAt(mission: Mission, at: Date = new Date()): boolean {
  if (!mission.scheduledTime) return true;

  const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(mission.scheduledTime);
  if (!match) return false;

  const scheduledMinutes = Number(match[1]) * 60 + Number(match[2]);
  return getMissionLocalContext(mission, at).minutesSinceMidnight >= scheduledMinutes;
}

/** Date key in the timezone associated with the mission. */
export function getMissionDateKey(mission: Mission, at: Date = new Date()): string {
  return getMissionLocalContext(mission, at).dateKey;
}

export function calculateChildStarBalance(
  transactions: StarTransaction[],
  childId: string,
  familyId: string
): number {
  return transactions
    .filter((tx) => tx.familyId === familyId && tx.childId === childId)
    .reduce((sum, tx) => sum + (tx.amount || 0), 0);
}

export function canActivateChildProfile(
  children: ChildProfile[],
  familyId: string,
  planTier: 'free' | 'premium',
  childIdToExclude?: string
): { allowed: boolean; reason?: string } {
  const plan = PLAN_CONFIGS[planTier] || PLAN_CONFIGS.free;
  const currentActiveCount = children.filter(
    (c) => c.familyId === familyId && c.status === 'active' && c.id !== childIdToExclude
  ).length;

  if (currentActiveCount >= plan.maxActiveChildren) {
    return {
      allowed: false,
      reason: `O seu ${plan.name} permite no máximo ${plan.maxActiveChildren} perfil(is) de criança ativo(s). Faça upgrade para o Plano Família Premium para gerenciar até ${PLAN_CONFIGS.premium.maxActiveChildren} crianças.`
    };
  }

  return { allowed: true };
}

export function canActivateMission(
  missions: Mission[],
  familyId: string,
  planTier: 'free' | 'premium',
  missionIdToExclude?: string
): { allowed: boolean; reason?: string } {
  const plan = PLAN_CONFIGS[planTier] || PLAN_CONFIGS.free;
  const currentActiveCount = missions.filter(
    (m) => m.familyId === familyId && m.status === 'active' && m.id !== missionIdToExclude
  ).length;

  if (currentActiveCount >= plan.maxActiveMissions) {
    return {
      allowed: false,
      reason: `O seu ${plan.name} permite no máximo ${plan.maxActiveMissions} missões ativas simultâneas. Faça upgrade para o Plano Família Premium para cadastrar até ${PLAN_CONFIGS.premium.maxActiveMissions} missões.`
    };
  }

  return { allowed: true };
}

export function hasDuplicateCompletionForDate(
  completions: MissionCompletion[],
  missionId: string,
  childId: string,
  dateKey: string
): boolean {
  return completions.some(
    (c) =>
      c.missionId === missionId &&
      c.childId === childId &&
      c.dateKey === dateKey &&
      c.status !== 'rejected'
  );
}

export function hasStarRewardForCompletion(
  transactions: StarTransaction[],
  completionId: string
): boolean {
  return transactions.some(
    (tx) => tx.type === 'mission_reward' && tx.referenceId === completionId
  );
}

export function validateRewardRedemptionRequest(params: {
  reward: Reward;
  child: ChildProfile;
  familyId: string;
  currentBalance: number;
}): { allowed: boolean; reason?: string } {
  const { reward, child, familyId, currentBalance } = params;

  if (reward.familyId !== familyId || child.familyId !== familyId) {
    return { allowed: false, reason: 'A recompensa ou o perfil não pertencem a esta família.' };
  }

  // Treat corrupted/legacy records as invalid instead of allowing NaN or malformed
  // ledger values to flow into a debit transaction.
  if (
    !Number.isInteger(reward.costStars) ||
    reward.costStars < 1 ||
    reward.costStars > 1000 ||
    !Number.isInteger(reward.redemptionsCount) ||
    reward.redemptionsCount < 0 ||
    !Number.isFinite(currentBalance) ||
    currentBalance < 0
  ) {
    return { allowed: false, reason: 'Os dados de saldo ou custo da recompensa são inválidos.' };
  }

  if (
    reward.redemptionLimit !== undefined &&
    reward.redemptionLimit !== 0 &&
    (
      !Number.isInteger(reward.redemptionLimit) ||
      reward.redemptionLimit < 1 ||
      reward.redemptionLimit > 1000 ||
      reward.redemptionLimit < reward.redemptionsCount
    )
  ) {
    return { allowed: false, reason: 'O limite de resgates desta recompensa está inválido.' };
  }

  if (child.status !== 'active') {
    return { allowed: false, reason: 'Perfis arquivados não podem solicitar resgates.' };
  }

  if (!reward.available) {
    return { allowed: false, reason: 'Esta recompensa está temporariamente indisponível.' };
  }

  if (reward.authorizedChildId !== 'all' && reward.authorizedChildId !== child.id) {
    return { allowed: false, reason: 'Esta recompensa foi configurada exclusivamente para outro perfil.' };
  }

  if (
    typeof reward.redemptionLimit === 'number' &&
    reward.redemptionLimit > 0 &&
    reward.redemptionsCount >= reward.redemptionLimit
  ) {
    return { allowed: false, reason: 'O limite de resgates para esta recompensa foi atingido.' };
  }

  if (currentBalance < reward.costStars) {
    const missing = reward.costStars - currentBalance;
    return {
      allowed: false,
      reason: `Saldo insuficiente! São necessárias ${reward.costStars} estrelas, mas você possui ${currentBalance} (faltam ${missing} estrelas).`
    };
  }

  return { allowed: true };
}

export function evaluateRedemptionTransition(
  currentStatus: RedemptionStatus,
  nextStatus: RedemptionStatus
): { valid: boolean; reason?: string; shouldRefundStars?: boolean } {
  if (currentStatus === nextStatus) {
    return { valid: false, reason: 'A recompensa já está neste status.' };
  }

  switch (currentStatus) {
    case 'requested':
      if (nextStatus === 'approved') {
        return { valid: true };
      }
      if (nextStatus === 'rejected') {
        return { valid: true, shouldRefundStars: true };
      }
      if (nextStatus === 'cancelled') {
        return { valid: true, shouldRefundStars: true };
      }
      return {
        valid: false,
        reason: 'Uma solicitação pendente só pode ser aprovada, rejeitada ou cancelada.'
      };

    case 'approved':
      if (nextStatus === 'delivered') {
        return { valid: true };
      }
      if (nextStatus === 'cancelled') {
        return { valid: true, shouldRefundStars: true };
      }
      return {
        valid: false,
        reason: 'Uma recompensa aprovada só pode ser marcada como entregue ou cancelada.'
      };

    case 'delivered':
      return { valid: false, reason: 'Esta recompensa já foi entregue e não pode mais ser alterada.' };

    case 'rejected':
      return { valid: false, reason: 'Esta solicitação foi rejeitada e encerrada.' };

    case 'cancelled':
      return { valid: false, reason: 'Este resgate foi cancelado e as estrelas já foram estornadas.' };

    default:
      return { valid: false, reason: 'Status desconhecido.' };
  }
}

// ----------------------------------------------------------------------------
// VALIDAÇÃO DE FOTO DO PERFIL INFANTIL (Segurança e LGPD)
// ----------------------------------------------------------------------------

export function validateProfilePhoto(photoDataUrl?: string): { valid: boolean; reason?: string } {
  if (!photoDataUrl) {
    return { valid: true };
  }

  if (typeof photoDataUrl !== 'string') {
    return { valid: false, reason: 'Formato inválido de imagem.' };
  }

  // Apenas formatos raster seguros permitidos via data URL: JPEG, PNG, WebP
  const isRasterDataUrl = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(photoDataUrl);
  if (!isRasterDataUrl) {
    return {
      valid: false,
      reason: 'Apenas imagens raster válidas (JPEG, PNG ou WebP) são permitidas. Imagens SVG ou links externos não são aceitos por segurança.'
    };
  }

  // Limite estrito de tamanho para evitar consumo excessivo de memória/JSON (~250 KB base64)
  if (photoDataUrl.length > 350_000) {
    return {
      valid: false,
      reason: 'A imagem é muito grande. O tamanho máximo permitido após compressão é de 250 KB.'
    };
  }

  return { valid: true };
}

// ----------------------------------------------------------------------------
// SÍNTESE DE FALA PARA CRIANÇAS (Web Speech API Text Builder)
// ----------------------------------------------------------------------------

export function buildMissionSpeechText(mission: Mission, lang: 'pt-BR' | 'en-US' = 'pt-BR'): string {
  const starsLabel =
    lang === 'en-US'
      ? mission.starsReward === 1 ? '1 star' : `${mission.starsReward} stars`
      : mission.starsReward === 1 ? '1 estrela' : `${mission.starsReward} estrelas`;

  if (lang === 'en-US') {
    const desc = mission.description ? `${mission.description}. ` : '';
    return `Mission: ${mission.title}. ${desc}This mission is worth ${starsLabel}! Let's do it, you can make magic happen!`;
  }

  const desc = mission.description ? `${mission.description}. ` : '';
  return `Missão: ${mission.title}. ${desc}Esta missão vale ${starsLabel}! Vamos lá, você consegue completar essa mágica!`;
}

// ----------------------------------------------------------------------------
// FORMATAÇÃO REGIONAL DE PREÇOS (Multi-moeda: BRL, USD, EUR)
// ----------------------------------------------------------------------------

export function formatCurrencyPrice(amount: number, currency: SupportedCurrency = 'BRL'): string {
  switch (currency) {
    case 'USD':
      return `$ ${amount.toFixed(2)}`;
    case 'EUR':
      return `€ ${amount.toFixed(2).replace('.', ',')}`;
    case 'BRL':
    default:
      return `R$ ${amount.toFixed(2).replace('.', ',')}`;
  }
}


export type RedemptionLimitValidation =
  | { valid: true; redemptionLimit?: number }
  | { valid: false; reason: string };

/**
 * A redemption limit is optional (unlimited when omitted/zero/null).
 * Lowering the limit below redemptions already recorded would corrupt its meaning.
 */
export function validateRewardRedemptionLimit(
  value: unknown,
  redemptionsCount: number
): RedemptionLimitValidation {
  if (!Number.isInteger(redemptionsCount) || redemptionsCount < 0) {
    return { valid: false, reason: 'A quantidade de resgates existente está inválida.' };
  }

  if (value === undefined || value === null || value === 0) {
    return { valid: true, redemptionLimit: undefined };
  }

  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 1000
  ) {
    return {
      valid: false,
      reason: 'O limite de resgates deve ser um número inteiro entre 1 e 1000, ou zero para remover o limite.'
    };
  }

  if (value < redemptionsCount) {
    return {
      valid: false,
      reason: 'O limite não pode ser inferior à quantidade de resgates já realizados.'
    };
  }

  return { valid: true, redemptionLimit: value };
}
