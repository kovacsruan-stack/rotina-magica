export type PlanTier = 'free' | 'premium';

export interface PlanConfig {
  tier: PlanTier;
  name: string;
  targetAudience: string;
  monthlyPriceBrl: number;
  yearlyPriceBrl: number;
  maxActiveChildren: number;
  maxActiveMissions: number;
  maxActiveRewards: number;
  features: string[];
}

export const PLAN_CONFIGS: Record<PlanTier, PlanConfig> = {
  free: {
    tier: 'free',
    name: 'Plano Gratuito',
    targetAudience: 'Para famílias iniciando a rotina positiva',
    monthlyPriceBrl: 0,
    yearlyPriceBrl: 0,
    maxActiveChildren: 1,
    maxActiveMissions: 10,
    maxActiveRewards: 15,
    features: [
      'Até 1 perfil infantil ativo',
      'Até 10 missões ativas simultâneas',
      'Sistema de estrelas e histórico auditável',
      'Catálogo de recompensas e aprovação de resgates',
      'Área infantil lúdica e segura com bloqueio por PIN'
    ]
  },
  premium: {
    tier: 'premium',
    name: 'Plano Família Premium',
    targetAudience: 'Para famílias com múltiplas crianças e rotinas completas',
    monthlyPriceBrl: 14.90,
    yearlyPriceBrl: 119.90,
    maxActiveChildren: 10,
    maxActiveMissions: 100,
    maxActiveRewards: 100,
    features: [
      'Até 10 perfis infantis ativos',
      'Até 100 missões ativas simultâneas',
      'Relatórios semanais detalhados por criança',
      'Múltiplos responsáveis sincronizados (em evolução)',
      'Suporte prioritário e exportação completa de dados'
    ]
  }
};

export type MissionCategory =
  | 'Higiene'
  | 'Organização'
  | 'Escola e estudos'
  | 'Alimentação'
  | 'Atividade física'
  | 'Sono'
  | 'Responsabilidades em casa'
  | 'Personalizadas';

export const MISSION_CATEGORIES: MissionCategory[] = [
  'Higiene',
  'Organização',
  'Escola e estudos',
  'Alimentação',
  'Atividade física',
  'Sono',
  'Responsabilidades em casa',
  'Personalizadas'
];

export type DayOfWeek = 'dom' | 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab';

export const DAYS_OF_WEEK: { id: DayOfWeek; label: string; short: string; jsDay: number }[] = [
  { id: 'dom', label: 'Domingo', short: 'Dom', jsDay: 0 },
  { id: 'seg', label: 'Segunda-feira', short: 'Seg', jsDay: 1 },
  { id: 'ter', label: 'Terça-feira', short: 'Ter', jsDay: 2 },
  { id: 'qua', label: 'Quarta-feira', short: 'Qua', jsDay: 3 },
  { id: 'qui', label: 'Quinta-feira', short: 'Qui', jsDay: 4 },
  { id: 'sex', label: 'Sexta-feira', short: 'Sex', jsDay: 5 },
  { id: 'sab', label: 'Sábado', short: 'Sáb', jsDay: 6 }
];

export type MissionFrequency = 'daily' | 'weekly' | 'once';

export type AvatarId = 'fox' | 'owl' | 'bear' | 'bunny' | 'lion' | 'astro';

export type ThemeColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'violet';

export interface FamilyAccount {
  id: string;
  familyName: string;
  guardianName: string;
  email: string;
  passwordHash: string; // Formato: scrypt$saltHex$derivedHex (com salt aleatório por conta) ou legado
  parentPinHash: string; // Formato: scrypt$saltHex$derivedHex (PIN nunca armazenado em texto plano)
  parentPinSalt?: string;
  parentPinAttempts?: number;
  parentPinLockedUntil?: string;
  parentPinResetRequired?: boolean;
  planTier: PlanTier;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripeSubscriptionStatus?: 'inactive' | 'active' | 'past_due' | 'canceled';
  /** Unix timestamp (seconds) of the latest applied Stripe subscription-related event. */
  stripeLastEventCreated?: number;
  lgpdConsent?: {
    consented: boolean;
    consentedAt: string;
    noticeVersion: string;
  };
  createdAt: string;
}

export interface ChildProfile {
  id: string;
  familyId: string;
  name: string;
  birthDate?: string;
  /** Optional optimized JPEG/WebP photo data URL (created by the parent dashboard). */
  photoDataUrl?: string;
  avatarId: AvatarId;
  themeColor: ThemeColor;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface Mission {
  id: string;
  familyId: string;
  childId: string; // ID específico da criança ou 'all' se aplicável a todas
  title: string;
  description: string;
  category: MissionCategory;
  icon: string;
  starsReward: number;
  daysOfWeek: DayOfWeek[];
  scheduledTime?: string; // Formato HH:mm opcional
  frequency: MissionFrequency;
  requiresApproval: boolean;
  status: 'active' | 'paused';
  createdAt: string;
}

export type CompletionStatus = 'pending_approval' | 'approved' | 'rejected';

export interface MissionCompletion {
  id: string;
  familyId: string;
  missionId: string;
  childId: string;
  dateKey: string; // YYYY-MM-DD
  status: CompletionStatus;
  starsAwarded: number;
  completedAt: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export type StarTransactionType =
  | 'mission_reward'
  | 'reward_redemption'
  | 'redemption_refund'
  | 'manual_bonus';

export interface StarTransaction {
  id: string;
  familyId: string;
  childId: string;
  type: StarTransactionType;
  amount: number; // Positivo para ganho, negativo para gasto
  description: string;
  referenceId: string; // ID único da conclusão ou do resgate (garante idempotência)
  createdAt: string;
}

export interface Reward {
  id: string;
  familyId: string;
  authorizedChildId: string; // ID da criança ou 'all'
  title: string;
  description: string;
  icon: string;
  costStars: number;
  available: boolean;
  redemptionLimit?: number;
  redemptionsCount: number;
  createdAt: string;
}

export type RedemptionStatus =
  | 'requested'
  | 'approved'
  | 'delivered'
  | 'rejected'
  | 'canceled';

export interface RewardRedemption {
  id: string;
  familyId: string;
  rewardId: string;
  childId: string;
  rewardTitle: string;
  costStars: number;
  status: RedemptionStatus;
  requestedAt: string;
  updatedAt: string;
  responseNote?: string;
}

export interface PasswordResetRecord {
  tokenHash: string;
  familyId: string;
  expiresAt: string;
  used: boolean;
}

export interface FamilySnapshot {
  family: Omit<FamilyAccount, 'passwordHash' | 'parentPinHash' | 'parentPinSalt'>;
  planConfig: PlanConfig;
  stripeConfigured: boolean;
  /** Whether a Stripe Customer exists for opening the hosted billing portal. */
  billingPortalAvailable?: boolean;
  children: ChildProfile[];
  missions: Mission[];
  completions: MissionCompletion[];
  transactions: StarTransaction[];
  rewards: Reward[];
  redemptions: RewardRedemption[];
}
