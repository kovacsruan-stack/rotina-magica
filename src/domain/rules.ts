import {
  DAYS_OF_WEEK,
  PLAN_CONFIGS,
  type ChildProfile,
  type DayOfWeek,
  type Mission,
  type MissionCompletion,
  type PlanTier,
  type RedemptionStatus,
  type Reward,
  type RewardRedemption,
  type StarTransaction
} from './types.ts';

/**
 * Calcula o saldo confiável de estrelas de uma criança a partir do razão (ledger) de transações.
 * Nunca permite retorno negativo por inconsistência; valida soma exata.
 */
export function calculateChildStarBalance(
  transactions: StarTransaction[],
  childId: string,
  familyId: string
): number {
  const rawTotal = transactions
    .filter(
      (tx) => tx.familyId === familyId && tx.childId === childId && Number.isSafeInteger(tx.amount)
    )
    .reduce((acc, tx) => acc + tx.amount, 0);
  // Safe individual amounts can still overflow when accumulated. Never expose
  // Infinity or an imprecise balance to authorize a reward redemption.
  return Number.isSafeInteger(rawTotal) ? Math.max(0, rawTotal) : 0;
}

/**
 * Verifica se já existe conclusão ativa (pendente ou aprovada) para a mesma missão, criança e data.
 * Impede concessão duplicada de estrelas na mesma data.
 */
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
      (c.status === 'pending_approval' || c.status === 'approved')
  );
}

/**
 * Verifica se já foi registrada uma transação de estrelas para a mesma referência de conclusão.
 */
export function hasStarRewardForCompletion(
  transactions: StarTransaction[],
  completionId: string
): boolean {
  return transactions.some(
    (tx) => tx.type === 'mission_reward' && tx.referenceId === completionId
  );
}

/**
 * Valida se a família pode adicionar ou ativar mais um perfil infantil conforme o plano contratado.
 */
export function canActivateChildProfile(
  existingChildren: ChildProfile[],
  familyId: string,
  planTier: PlanTier,
  editingChildId?: string
): { allowed: boolean; reason?: string; currentCount: number; maxAllowed: number } {
  const config = PLAN_CONFIGS[planTier] || PLAN_CONFIGS.free;
  const activeCount = existingChildren.filter(
    (c) => c.familyId === familyId && c.status === 'active' && c.id !== editingChildId
  ).length;

  if (activeCount >= config.maxActiveChildren) {
    return {
      allowed: false,
      currentCount: activeCount,
      maxAllowed: config.maxActiveChildren,
      reason: `O ${config.name} permite até ${config.maxActiveChildren} perfil(is) infantil(is) ativo(s). Arquive um perfil existente ou conheça o Plano Família Premium.`
    };
  }

  return {
    allowed: true,
    currentCount: activeCount,
    maxAllowed: config.maxActiveChildren
  };
}

/**
 * Valida se a família pode criar ou ativar mais uma missão conforme os limites comerciais do plano.
 */
export function canActivateMission(
  existingMissions: Mission[],
  familyId: string,
  planTier: PlanTier,
  editingMissionId?: string
): { allowed: boolean; reason?: string; currentCount: number; maxAllowed: number } {
  const config = PLAN_CONFIGS[planTier] || PLAN_CONFIGS.free;
  const activeCount = existingMissions.filter(
    (m) => m.familyId === familyId && m.status === 'active' && m.id !== editingMissionId
  ).length;

  if (activeCount >= config.maxActiveMissions) {
    return {
      allowed: false,
      currentCount: activeCount,
      maxAllowed: config.maxActiveMissions,
      reason: `O ${config.name} permite até ${config.maxActiveMissions} missões ativas simultâneas. Pause uma missão ou faça upgrade para o Plano Família Premium.`
    };
  }

  return {
    allowed: true,
    currentCount: activeCount,
    maxAllowed: config.maxActiveMissions
  };
}

/**
 * Valida se uma criança pode solicitar o resgate de uma recompensa.
 * Verifica isolamento familiar, disponibilidade, autorização de perfil, limite de estoque e saldo.
 */
export function validateRewardRedemptionRequest(params: {
  reward: Reward;
  child: ChildProfile;
  familyId: string;
  currentBalance: number;
}): { allowed: boolean; reason?: string } {
  const { reward, child, familyId, currentBalance } = params;

  if (reward.familyId !== familyId || child.familyId !== familyId) {
    return { allowed: false, reason: 'Acesso negado: dados pertencem a outra família.' };
  }

  if (child.status !== 'active') {
    return { allowed: false, reason: 'Este perfil infantil está arquivado.' };
  }

  if (!reward.available) {
    return { allowed: false, reason: 'Esta recompensa está pausada no momento.' };
  }

  if (reward.authorizedChildId !== 'all' && reward.authorizedChildId !== child.id) {
    return { allowed: false, reason: 'Esta recompensa não está atribuída a este perfil.' };
  }

  if (!Number.isSafeInteger(reward.redemptionsCount) || reward.redemptionsCount < 0) {
    return { allowed: false, reason: 'Contagem de resgates inválida.' };
  }

  if (reward.redemptionLimit !== undefined &&
      (!Number.isSafeInteger(reward.redemptionLimit) || reward.redemptionLimit < 0)) {
    return { allowed: false, reason: 'Limite de resgates inválido.' };
  }

  if (typeof reward.redemptionLimit === 'number' &&
      reward.redemptionLimit > 0 &&
      reward.redemptionsCount >= reward.redemptionLimit) {
    return { allowed: false, reason: 'O limite de resgates desta recompensa já foi atingido.' };
  }

  // Estrelas são unidades inteiras. Rejeitar NaN/Infinity e frações antes de
  // qualquer débito evita que dados malformados contaminem o ledger.
  if (!Number.isSafeInteger(reward.costStars) || reward.costStars <= 0) {
    return { allowed: false, reason: 'Custo em estrelas inválido.' };
  }

  if (!Number.isSafeInteger(currentBalance) || currentBalance < 0) {
    return { allowed: false, reason: 'Saldo de estrelas inválido.' };
  }

  if (currentBalance < reward.costStars) {
    const missing = reward.costStars - currentBalance;
    return {
      allowed: false,
      reason: `Saldo insuficiente. Faltam ${missing} estrela(s) para resgatar esta recompensa.`
    };
  }

  return { allowed: true };
}

/**
 * Define como transições de status de resgate funcionam e se devem estornar estrelas.
 * Quando a criança solicita um resgate, as estrelas são debitadas imediatamente para evitar gasto duplo.
 * Se o resgate for 'rejected' (recusado pelos pais) ou 'canceled' (cancelado), as estrelas são integralmente estornadas uma única vez.
 */
export function evaluateRedemptionTransition(
  currentStatus: RedemptionStatus,
  nextStatus: RedemptionStatus
): { valid: boolean; shouldRefundStars: boolean; reason?: string } {
  if (currentStatus === nextStatus) {
    return { valid: false, shouldRefundStars: false, reason: 'O resgate já está neste estado.' };
  }

  if (currentStatus === 'delivered' || currentStatus === 'rejected' || currentStatus === 'canceled') {
    return {
      valid: false,
      shouldRefundStars: false,
      reason: `Não é possível alterar um resgate que já foi ${translateRedemptionStatus(currentStatus).toLowerCase()}.`
    };
  }

  if (currentStatus === 'requested') {
    if (nextStatus === 'approved' || nextStatus === 'delivered') {
      return { valid: true, shouldRefundStars: false };
    }
    if (nextStatus === 'rejected' || nextStatus === 'canceled') {
      return { valid: true, shouldRefundStars: true };
    }
  }

  if (currentStatus === 'approved') {
    if (nextStatus === 'delivered') {
      return { valid: true, shouldRefundStars: false };
    }
    if (nextStatus === 'canceled' || nextStatus === 'rejected') {
      return { valid: true, shouldRefundStars: true };
    }
  }

  return {
    valid: false,
    shouldRefundStars: false,
    reason: 'Transição de estado não permitida.'
  };
}

export function translateRedemptionStatus(status: RedemptionStatus): string {
  switch (status) {
    case 'requested':
      return 'Solicitada';
    case 'approved':
      return 'Aprovada';
    case 'delivered':
      return 'Entregue';
    case 'rejected':
      return 'Recusada';
    case 'canceled':
      return 'Cancelada';
  }
}

/** Strict calendar-date validation for API/domain values using YYYY-MM-DD. */
export function isValidCalendarDateKey(dateKey: string): boolean {
  if (typeof dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

export function getDayOfWeekCodeFromDateString(dateKey: string): DayOfWeek {
  const [year, month, day] = dateKey.split('-').map(Number);
  const dt = new Date(year, (month || 1) - 1, day || 1);
  const found = DAYS_OF_WEEK.find((d) => d.jsDay === dt.getDay());
  return found ? found.id : 'seg';
}

export function filterMissionsForChildAndDate(
  missions: Mission[],
  childId: string,
  dateKey: string
): Mission[] {
  const dayCode = getDayOfWeekCodeFromDateString(dateKey);
  return missions
    .filter(
      (m) =>
        m.status === 'active' &&
        (m.childId === 'all' || m.childId === childId) &&
        m.daysOfWeek.includes(dayCode)
    )
    .sort((a, b) => (a.scheduledTime || '99:99').localeCompare(b.scheduledTime || '99:99'));
}
