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

export function validateDaysOfWeek(days: unknown): {
  valid: boolean;
  days: DayOfWeek[];
  reason?: string;
} {
  if (!Array.isArray(days) || days.length === 0) {
    return {
      valid: false,
      days: [],
      reason: 'Selecione pelo menos um dia da semana para a missão.'
    };
  }

  const normalized = new Set<DayOfWeek>();
  for (const item of days) {
    const num = Number(item);
    if (!Number.isInteger(num) || num < 0 || num > 6) {
      return {
        valid: false,
        days: [],
        reason: 'Dias da semana inválidos. Utilize valores de 0 (Domingo) a 6 (Sábado).'
      };
    }
    normalized.add(num as DayOfWeek);
  }

  return {
    valid: true,
    days: Array.from(normalized).sort((a, b) => a - b)
  };
}

export function validateCompletionDateKey(
  dateKey: string,
  referenceDate: Date = new Date()
): { valid: boolean; dayOfWeek?: DayOfWeek; reason?: string } {
  if (!dateKey || typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    return {
      valid: false,
      reason: 'Formato de data inválido para conclusão da missão (use AAAA-MM-DD).'
    };
  }

  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  const parsedUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (
    Number.isNaN(parsedUtc.getTime()) ||
    parsedUtc.getUTCFullYear() !== year ||
    parsedUtc.getUTCMonth() !== month - 1 ||
    parsedUtc.getUTCDate() !== day
  ) {
    return {
      valid: false,
      reason: 'A data informada para conclusão da missão não existe no calendário.'
    };
  }

  // Tolerância de fuso horário de até +1 dia no futuro e até 7 dias no passado
  const refUtcNoon = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
    12,
    0,
    0
  );
  const diffDays = (parsedUtc.getTime() - refUtcNoon) / (1000 * 60 * 60 * 24);

  if (diffDays > 1.5) {
    return {
      valid: false,
      reason: 'Não é permitido concluir missões em datas futuras.'
    };
  }

  if (diffDays < -7.5) {
    return {
      valid: false,
      reason: 'Não é permitido registrar conclusões retroativas com mais de 7 dias.'
    };
  }

  return {
    valid: true,
    dayOfWeek: parsedUtc.getUTCDay() as DayOfWeek
  };
}

export function validateManualStarAdjustment(params: {
  amount: number;
  currentBalance: number;
  description: string;
}): { valid: boolean; reason?: string } {
  const { amount, currentBalance, description } = params;

  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount === 0) {
    return {
      valid: false,
      reason: 'O ajuste de estrelas deve ser um número inteiro diferente de zero.'
    };
  }

  if (amount > 500 || amount < -500) {
    return {
      valid: false,
      reason: 'O ajuste manual deve ser entre -500 e +500 estrelas por operação.'
    };
  }

  if (currentBalance + amount < 0) {
    return {
      valid: false,
      reason: `O ajuste deixaria o saldo negativo (saldo atual: ${currentBalance} estrelas).`
    };
  }

  if (!description || description.trim().length < 3) {
    return {
      valid: false,
      reason: 'Informe o motivo do ajuste de estrelas (mínimo de 3 caracteres).'
    };
  }

  return { valid: true };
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

  if (child.status !== 'active') {
    return { allowed: false, reason: 'Este perfil infantil está arquivado e não pode solicitar resgates.' };
  }

  if (!reward.available) {
    return { allowed: false, reason: 'Esta recompensa está temporariamente indisponível.' };
  }

  if (!Number.isFinite(reward.costStars) || reward.costStars < 1) {
    return { allowed: false, reason: 'Custo de estrelas inválido para esta recompensa.' };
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
