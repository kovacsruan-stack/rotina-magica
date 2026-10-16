export type AvatarId =
  | 'fox'
  | 'bear'
  | 'lion'
  | 'rabbit'
  | 'panda'
  | 'cat'
  | 'dog'
  | 'star'
  | 'rocket'
  | 'unicorn';

export type ThemeColor =
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'rose'
  | 'violet'
  | 'indigo'
  | 'orange';

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const MISSION_CATEGORIES = [
  'Higiene',
  'Estudos',
  'Organização',
  'Saúde',
  'Autonomia',
  'Personalizadas'
] as const;

export type MissionCategory = (typeof MISSION_CATEGORIES)[number];

export type MissionFrequency = 'daily' | 'weekly' | 'custom';

export type RedemptionStatus =
  | 'requested'
  | 'approved'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export interface ChildProfile {
  id: string;
  familyId: string;
  name: string;
  birthDate?: string;
  avatarId: AvatarId;
  themeColor: ThemeColor;
  status: 'active' | 'archived';
  createdAt: string;
}

export interface Mission {
  id: string;
  familyId: string;
  childId: string; // 'all' or specific childId
  title: string;
  description?: string;
  category: MissionCategory;
  icon: string;
  starsReward: number;
  daysOfWeek: DayOfWeek[];
  scheduledTime?: string;
  frequency: MissionFrequency;
  requiresApproval: boolean;
  status: 'active' | 'paused';
  createdAt: string;
}

export interface MissionCompletion {
  id: string;
  familyId: string;
  missionId: string;
  childId: string;
  dateKey: string; // YYYY-MM-DD
  status: 'pending_approval' | 'approved' | 'rejected';
  starsAwarded: number;
  completedAt: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface StarTransaction {
  id: string;
  familyId: string;
  childId: string;
  type: 'mission_reward' | 'reward_redemption' | 'redemption_refund' | 'manual_adjustment';
  amount: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

export interface Reward {
  id: string;
  familyId: string;
  authorizedChildId: string; // 'all' or childId
  title: string;
  description?: string;
  icon: string;
  costStars: number;
  available: boolean;
  redemptionLimit?: number;
  redemptionsCount: number;
  createdAt: string;
}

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

export interface LgpdConsent {
  consented: boolean;
  consentedAt: string;
  noticeVersion: string;
}

export interface Family {
  id: string;
  familyName: string;
  guardianName: string;
  email: string;
  passwordHash: string;
  parentPinHash: string;
  parentPinSalt?: string;
  parentPinAttempts?: number;
  parentPinLockedUntil?: string;
  planTier: 'free' | 'premium';
  stripeSubscriptionStatus: 'active' | 'inactive' | 'past_due';
  lgpdConsent?: LgpdConsent;
  createdAt: string;
}

export type SafeFamily = Omit<Family, 'passwordHash' | 'parentPinHash' | 'parentPinSalt'>;

export interface PlanConfig {
  name: string;
  tier: 'free' | 'premium';
  maxActiveChildren: number;
  maxActiveMissions: number;
  monthlyPriceBrl: number;
  yearlyPriceBrl: number;
}

export const PLAN_CONFIGS: Record<'free' | 'premium', PlanConfig> = {
  free: {
    name: 'Plano Gratuito',
    tier: 'free',
    maxActiveChildren: 1,
    maxActiveMissions: 10,
    monthlyPriceBrl: 0,
    yearlyPriceBrl: 0
  },
  premium: {
    name: 'Família Premium',
    tier: 'premium',
    maxActiveChildren: 10,
    maxActiveMissions: 100,
    monthlyPriceBrl: 14.90,
    yearlyPriceBrl: 119.90
  }
};

export interface FamilySnapshot {
  family: SafeFamily;
  planConfig: PlanConfig;
  stripeConfigured: boolean;
  children: ChildProfile[];
  missions: Mission[];
  completions: MissionCompletion[];
  transactions: StarTransaction[];
  rewards: Reward[];
  redemptions: RewardRedemption[];
}

export interface Session {
  token: string;
  familyId: string;
  expiresAt: string;
}

export interface PasswordResetTokenRecord {
  tokenHash: string;
  familyId: string;
  expiresAt: string;
  used: boolean;
}

export interface DatabaseSchema {
  families: Family[];
  sessions: Session[];
  passwordResetTokens: PasswordResetTokenRecord[];
  children: ChildProfile[];
  missions: Mission[];
  completions: MissionCompletion[];
  transactions: StarTransaction[];
  rewards: Reward[];
  redemptions: RewardRedemption[];
}
