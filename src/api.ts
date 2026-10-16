import type {
  AvatarId,
  ChildProfile,
  DayOfWeek,
  FamilySnapshot,
  Mission,
  MissionCategory,
  MissionFrequency,
  RedemptionStatus,
  Reward,
  ThemeColor
} from './domain/types.ts';

const TOKEN_KEY = 'rotina_magica_token';
let volatileToken: string | null = null;

export function getStoredToken(): string | null {
  try {
    const storedToken = window.localStorage.getItem(TOKEN_KEY);
    if (storedToken) {
      volatileToken = storedToken;
      return storedToken;
    }
    return volatileToken;
  } catch {
    // Keep the active tab usable if storage becomes unavailable after authentication.
    return volatileToken;
  }
}

export function setStoredToken(token: string): void {
  volatileToken = token;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    throw new Error(
      'Não foi possível salvar sua sessão neste navegador. Habilite o armazenamento local e tente entrar novamente.'
    );
  }
}

export function clearStoredToken(): void {
  volatileToken = null;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Logout must still clear in-memory app state even if browser storage is unavailable.
  }
}

async function persistAuthToken(token: string): Promise<void> {
  try {
    setStoredToken(token);
  } catch (error) {
    // If storage is blocked, revoke the newly-created server session instead of leaving
    // an unreachable live session behind. This is best-effort; preserve the storage error.
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => undefined);
    clearStoredToken();
    throw error;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(endpoint, {
      ...options,
      headers
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('A solicitação foi cancelada. Tente novamente.');
    }
    throw new Error('Não foi possível conectar ao Rotina Mágica. Verifique sua conexão e tente novamente.');
  }

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Erro na comunicação com o servidor.');
  }

  return data as T;
}

export const api = {
  // Auth
  async login(email: string, password: string): Promise<{ token: string; snapshot: FamilySnapshot }> {
    const data = await request<{ token: string; snapshot: FamilySnapshot }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    await persistAuthToken(data.token);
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
    await persistAuthToken(data.token);
    return data;
  },



  async logout(): Promise<void> {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      clearStoredToken();
    }
  },

  async verifyPin(pin: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>('/api/auth/verify-pin', {
      method: 'POST',
      body: JSON.stringify({ pin })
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
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/family/settings', {
      method: 'PATCH',
      body: JSON.stringify(body)
    });
  },

  async exportData(): Promise<Blob> {
    const token = getStoredToken();
    const res = await fetch('/api/family/export', {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });
    if (!res.ok) throw new Error('Erro ao exportar dados.');
    return res.blob();
  },

  async deleteAccount(password: string, confirmation: string): Promise<void> {
    await request('/api/family/account', {
      method: 'DELETE',
      body: JSON.stringify({ password, confirmation })
    });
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
    updates: Partial<ChildProfile>
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/children/${childId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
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
    timeZone?: string;
    frequency?: MissionFrequency;
    requiresApproval?: boolean;
  }): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>('/api/missions', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  async createMissionsFromTemplates(data: {
    templateIds: string[];
    childId?: string;
    timeZone: string;
    customizations?: Record<string, {
      scheduledTime?: string | null;
      starsReward?: number;
      daysOfWeek?: DayOfWeek[];
      requiresApproval?: boolean;
    }>;
  }): Promise<{
    snapshot: FamilySnapshot;
    createdCount: number;
    skippedCount: number;
    createdTitles: string[];
  }> {
    return request('/api/missions/from-templates', {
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

  async completeMission(
    missionId: string,
    childId: string,
    dateKey?: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/missions/${missionId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ childId, dateKey })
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
    updates: Partial<Reward>
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/rewards/${rewardId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates)
    });
  },

  async redeemReward(
    rewardId: string,
    childId: string
  ): Promise<{ snapshot: FamilySnapshot }> {
    return request<{ snapshot: FamilySnapshot }>(`/api/rewards/${rewardId}/redeem`, {
      method: 'POST',
      body: JSON.stringify({ childId })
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

  // Billing
  async getCheckoutSession(cycle: 'monthly' | 'yearly'): Promise<{
    configured: boolean;
    checkoutUrl?: string;
    sessionId?: string;
    cycle?: 'monthly' | 'yearly';
    currency?: 'BRL' | 'USD' | 'EUR';
    error?: string;
    missingEnvVars?: string[];
  }> {
    return request('/api/billing/checkout-session', {
      method: 'POST',
      body: JSON.stringify({ cycle })
    });
  },

  async confirmCheckoutSession(sessionId: string): Promise<{
    confirmed: boolean;
    snapshot?: FamilySnapshot | null;
    error?: string;
  }> {
    return request('/api/billing/checkout-session/confirm', {
      method: 'POST',
      body: JSON.stringify({ sessionId })
    });
  },

  async getBillingPortalSession(): Promise<{
    configured: boolean;
    portalUrl?: string;
    error?: string;
  }> {
    return request('/api/billing/portal-session', {
      method: 'POST',
      body: JSON.stringify({})
    });
  },

  async createFamilyInvite(parentPin: string): Promise<{ inviteUrl: string; expiresAt: string }> {
    return request('/api/family/invites', {
      method: 'POST',
      body: JSON.stringify({ parentPin })
    });
  },

  async acceptFamilyInvite(data: {
    token: string;
    guardianName: string;
    email: string;
    password: string;
  }): Promise<{ token: string; snapshot: FamilySnapshot }> {
    const result = await request<{ token: string; snapshot: FamilySnapshot }>(
      '/api/family/invites/accept',
      {
        method: 'POST',
        body: JSON.stringify(data)
      }
    );
    setStoredToken(result.token);
    return result;
  },

  async revokeFamilyMember(memberId: string, parentPin: string): Promise<{ snapshot: FamilySnapshot }> {
    return request(`/api/family/members/${encodeURIComponent(memberId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ parentPin })
    });
  }
};
