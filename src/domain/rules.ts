import type {
  ChildProfile,
  Mission,
  MissionCompletion,
  RedemptionStatus,
  Reward,
  StarTransaction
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
