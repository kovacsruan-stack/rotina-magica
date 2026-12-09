import type {
  AvatarId,
  ChildProfile,
  DayOfWeek,
  FamilySnapshot,
  LumiAccessoryId,
  LumiCustomization,
  LumiSceneryId,
  Mission,
  MissionCategory,
  MissionFrequency,
  RedemptionStatus,
  Reward,
  SupportedCurrency,
  ThemeColor
} from './domain/types.ts';

const TOKEN_KEY = 'rotina_magica_token';
const DEFAULT_TIMEOUT_MS = 15_000;
const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const GUARDIAN_PIN_REQUIRED_EVENT = 'rotina_magica_pin_required';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 403 && data?.code === 'PIN_REQUIRED' && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(GUARDIAN_PIN_REQUIRED_EVENT));
      }
      throw new Error(data.error || 'Erro na comunicação com o servidor.');
    }

    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('A conexão demorou muito para responder. Verifique sua internet e tente novamente.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export const api = {
  // Auth
  async login(email: string, password: string): Promise<{ token: string; snapshot: FamilySnapshot }> {
    const data = await request<{ token: string; snapshot: FamilySnapshot }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setStoredToken(data.token);
    return data;
  },

  async register(params: {
    familyName: string;
    guardianName: string;
    childName?: string;
    email: string;
    password: string;
    parentPin: string;
    lgpdConsent: boolean;
    lgpdNoticeVersion?: string;
  }): Promise<{ token: string; snapshot: FamilySnapshot }> {
    const data = await request<{ token: string; snapshot: FamilySnapshot }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params)
    });
    setStoredToken(data.token);
    return data;
  },

  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      clearStoredToken();
    }
  },

  async verifyPin(pin: string): Promise<{ ok: boolean; snapshot?: FamilySnapshot }> {
    return request<{ ok: boolean; snapshot?: FamilySnapshot }>('/api/auth/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin })
    });
  },

  async lockGuardian(): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>('/api/auth/lock-guardian', {
      method: 'POST'
    });
  },

  async requestPasswordReset(email: string): Promise<{ ok: boolean; message: string; devResetToken?: string }> {
    return request('/api/auth/request-password-reset', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  },

  async resetPassword(token: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword })
    });
  },

  // Family
  async getSnapshot(): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/family/snapshot');
  },

  async updateSettings(body: {
    familyName?: string;
    guardianName?: string;
    currentPin?: string;
    newPin?: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/family/settings', {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
  },

  async exportData(): Promise<Blob> {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/api/family/export`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Erro ao exportar dados.');
    }
    return res.blob();
  },

  async deleteAccount(): Promise<void> {
    await request('/api/family/account', { method: 'DELETE' });
    clearStoredToken();
  },

  // Children
  async createChild(data: {
    name: string;
    age?: number;
    birthDate?: string;
    avatarId: AvatarId;
    themeColor: ThemeColor;
    photoUrl?: string;
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/children', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateChild(
    childId: string,
    updates: Partial<ChildProfile> & { photoUrl?: string | null }
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/children/${childId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async deleteChild(childId: string): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/children/${childId}`, {
      method: 'DELETE'
    });
  },

  // Missions
  async createMission(data: {
    childId?: string;
    title: string;
    description?: string;
    category: MissionCategory;
    icon: string;
    starsReward: number;
    daysOfWeek: DayOfWeek[];
    scheduledTime?: string;
    frequency?: MissionFrequency;
    requiresApproval?: boolean;
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/missions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateMission(
    missionId: string,
    updates: Partial<Mission>
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/missions/${missionId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async deleteMission(missionId: string): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/missions/${missionId}`, {
      method: 'DELETE'
    });
  },

  async completeMission(
    missionId: string,
    childId: string,
    dateKey?: string,
    idempotencyKey?: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/missions/${missionId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ childId, dateKey, idempotencyKey })
    });
  },

  async reviewCompletion(
    completionId: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/completions/${completionId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reviewNote })
    });
  },

  // Stars Manual Adjustment
  async adjustStars(data: {
    childId: string;
    amount: number;
    description: string;
    idempotencyKey?: string;
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/stars/adjust', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Rewards
  async createReward(data: {
    title: string;
    description?: string;
    icon?: string;
    costStars: number;
    authorizedChildId?: string;
    redemptionLimit?: number;
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/rewards', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async updateReward(
    rewardId: string,
    updates: Partial<Reward> & { redemptionLimit?: number | null }
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/rewards/${rewardId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async deleteReward(rewardId: string): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/rewards/${rewardId}`, {
      method: 'DELETE'
    });
  },

  async redeemReward(
    rewardId: string,
    childId: string,
    idempotencyKey?: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/rewards/${rewardId}/redeem`, {
      method: 'POST',
      body: JSON.stringify({ childId, idempotencyKey })
    });
  },

  async updateRedemptionStatus(
    redemptionId: string,
    nextStatus: RedemptionStatus,
    responseNote?: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/redemptions/${redemptionId}/status`, {
      method: 'POST',
      body: JSON.stringify({ nextStatus, responseNote })
    });
  },

  // Lumi Shop & Customization
  async updateLumiCustomization(
    childId: string,
    customization: Partial<LumiCustomization>
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/children/${childId}/lumi-customization`, {
      method: 'POST',
      body: JSON.stringify(customization)
    });
  },

  async buyLumiShopItem(
    childId: string,
    itemId: LumiAccessoryId | LumiSceneryId
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/children/${childId}/lumi-shop/buy`, {
      method: 'POST',
      body: JSON.stringify({ itemId })
    });
  },

  // Ready-Made Templates
  async applyRoutineTemplatePack(
    packId: string,
    targetChildId?: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/templates/apply-routine', {
      method: 'POST',
      body: JSON.stringify({ packId, targetChildId })
    });
  },

  async applyRewardTemplate(
    templateId: string,
    targetChildId?: string,
    costStars?: number
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/templates/apply-reward', {
      method: 'POST',
      body: JSON.stringify({ templateId, targetChildId, costStars })
    });
  },

  // Billing
  async getCheckoutSession(
    cycle: 'monthly' | 'yearly',
    currency: SupportedCurrency = 'BRL'
  ): Promise<any> {
    return request('/api/billing/checkout-session', {
      method: 'POST',
      body: JSON.stringify({ cycle, currency })
    });
  }
};
