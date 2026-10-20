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

export type LumiAccessoryId =
  | 'wizard_hat'
  | 'star_crown'
  | 'party_hat'
  | 'flower_wreath'
  | 'adventurer_cap'
  | 'star_glasses'
  | 'cool_shades'
  | 'reading_glasses'
  | 'magic_cape'
  | 'cozy_scarf'
  | 'hero_badge'
  | 'bowtie'
  | 'magic_wand'
  | 'star_lantern';

export type LumiSceneryId =
  | 'cozy_room'
  | 'enchanted_forest'
  | 'space_galaxy'
  | 'dream_park';

export interface LumiCustomization {
  equippedHead?: LumiAccessoryId;
  equippedFace?: LumiAccessoryId;
  equippedNeck?: LumiAccessoryId;
  equippedHand?: LumiAccessoryId;
  equippedScenery: LumiSceneryId;
  unlockedItems: Array<LumiAccessoryId | LumiSceneryId>;
}

export interface ChildProfile {
  id: string;
  familyId: string;
  name: string;
  age?: number; // Idade da criança (ex: 3 a 12 anos)
  birthDate?: string;
  avatarId: AvatarId;
  photoUrl?: string; // Optional child profile photo (sanitized compressed raster data URL)
  themeColor: ThemeColor;
  status: 'active' | 'archived';
  lumiCustomization?: LumiCustomization;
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
  idempotencyKey?: string;
}

export interface StarTransaction {
  id: string;
  familyId: string;
  childId: string;
  type: 'mission_reward' | 'reward_redemption' | 'redemption_refund' | 'manual_adjustment' | 'lumi_shop_purchase';
  amount: number;
  description: string;
  referenceId?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface TemplateMissionItem {
  title: string;
  titleEn?: string;
  description?: string;
  descriptionEn?: string;
  category: MissionCategory;
  icon: string;
  starsReward: number;
  daysOfWeek: DayOfWeek[];
  scheduledTime?: string;
  frequency: MissionFrequency;
  requiresApproval: boolean;
}

export interface RoutineTemplatePack {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  category: MissionCategory;
  targetAgeRange: string;
  isPremiumOnly: boolean;
  badge?: string;
  missions: TemplateMissionItem[];
}

export interface RewardTemplateItem {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  suggestedCostStars: number;
  category: 'experience' | 'privilege' | 'treat' | 'activity';
  isPremiumOnly: boolean;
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
  idempotencyKey?: string;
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

export type SupportedCurrency = 'BRL' | 'USD' | 'EUR';

export interface PlanConfig {
  name: string;
  tier: 'free' | 'premium';
  maxActiveChildren: number;
  maxActiveMissions: number;
  monthlyPriceBrl: number;
  yearlyPriceBrl: number;
  prices: Record<
    SupportedCurrency,
    {
      monthly: number;
      yearly: number;
      symbol: string;
    }
  >;
}

export const PLAN_CONFIGS: Record<'free' | 'premium', PlanConfig> = {
  free: {
    name: 'Plano Gratuito',
    tier: 'free',
    maxActiveChildren: 1,
    maxActiveMissions: 10,
    monthlyPriceBrl: 0,
    yearlyPriceBrl: 0,
    prices: {
      BRL: { monthly: 0, yearly: 0, symbol: 'R$' },
      USD: { monthly: 0, yearly: 0, symbol: '$' },
      EUR: { monthly: 0, yearly: 0, symbol: '€' }
    }
  },
  premium: {
    name: 'Família Premium',
    tier: 'premium',
    maxActiveChildren: 10,
    maxActiveMissions: 100,
    monthlyPriceBrl: 14.9,
    yearlyPriceBrl: 119.9,
    prices: {
      BRL: { monthly: 14.9, yearly: 119.9, symbol: 'R$' },
      USD: { monthly: 4.99, yearly: 39.99, symbol: '$' },
      EUR: { monthly: 4.49, yearly: 35.99, symbol: '€' }
    }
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
  guardianVerifiedUntil?: string;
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
  billingEvents?: Array<{ id: string; type: string; familyId?: string; handledAt: string }>;
}
