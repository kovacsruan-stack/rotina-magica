import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import {
  AvatarId,
  ChildProfile,
  DayOfWeek,
  FamilySnapshot,
  Mission,
  MissionCategory,
  MissionFrequency,
  RedemptionStatus,
  Reward
} from './domain/types';
import { ChildExperience } from './components/ChildExperience';
import { ParentDashboard, ParentTab } from './components/ParentDashboard';
import { AuthAndLanding } from './components/AuthAndLanding';

const TOKEN_STORAGE_KEY = 'rotina_magica_session_token';

function getTodayDateKey(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function App() {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [snapshot, setSnapshot] = useState<FamilySnapshot | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<'parent' | 'child'>('parent');
  const [parentTab, setParentTab] = useState<ParentTab>(() => window.location.pathname.startsWith('/billing/') ? 'settings' : 'overview');
  const [selectedChildId, setSelectedChildId] = useState<string>('');

  // Modal de PIN Parental para sair da Experiência Infantil e voltar ao Painel dos Responsáveis
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const apiFetch = async <T,>(
    url: string,
    options: RequestInit = {},
    overrideToken?: string | null
  ): Promise<T> => {
    const activeToken = overrideToken !== undefined ? overrideToken : token;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>)
    };
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || 'Ocorreu um erro ao comunicar com o servidor.');
    }
    return data as T;
  };

  useEffect(() => {
    let mounted = true;

    async function bootstrapSession() {
      setLoading(true);
      try {
        if (token) {
          const data = await apiFetch<{ snapshot: FamilySnapshot }>(
            '/api/family/snapshot',
            {},
            token
          );
          if (mounted) {
            setSnapshot(data.snapshot);
            const firstActive = data.snapshot.children.find((c) => c.status === 'active');
            if (firstActive) setSelectedChildId(firstActive.id);
          }
          return;
        }

        // Sem token válido, exibe login/cadastro. A demonstração só inicia
        // após ação explícita do usuário em AuthAndLanding.
        if (mounted) {
          setSnapshot(null);
          setToken(null);
        }
      } catch {
        if (mounted) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setSnapshot(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    bootstrapSession();
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogin = async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; snapshot: FamilySnapshot }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password })
      },
      null
    );
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    setToken(res.token);
    setSnapshot(res.snapshot);
    const firstActive = res.snapshot.children.find((c) => c.status === 'active');
    if (firstActive) setSelectedChildId(firstActive.id);
    setViewMode('parent');
  };

  const handleRegister = async (payload: {
    familyName: string;
    guardianName: string;
    email: string;
    password: string;
    parentPin: string;
    lgpdConsent?: boolean;
    lgpdNoticeVersion?: string;
  }) => {
    const res = await apiFetch<{ token: string; snapshot: FamilySnapshot }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      null
    );
    localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    setToken(res.token);
    setSnapshot(res.snapshot);
    setViewMode('parent');
    setParentTab('children');
  };

  const handleRequestPasswordReset = async (email: string) => {
    return apiFetch<{ ok: boolean; message: string; devResetToken?: string }>(
      '/api/auth/request-password-reset',
      {
        method: 'POST',
        body: JSON.stringify({ email })
      },
      null
    );
  };

  const handleResetPassword = async (resetToken: string, newPassword: string) => {
    const res = await apiFetch<{ ok: boolean; message: string }>(
      '/api/auth/reset-password',
      {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword })
      },
      null
    );
    return res.message;
  };

  const handleEnterDemoFamily = async () => {
    const demo = await apiFetch<{ token: string; snapshot: FamilySnapshot }>(
      '/api/auth/demo-session',
      { method: 'POST' },
      null
    );
    localStorage.setItem(TOKEN_STORAGE_KEY, demo.token);
    setToken(demo.token);
    setSnapshot(demo.snapshot);
    const firstActive = demo.snapshot.children.find((c) => c.status === 'active');
    if (firstActive) setSelectedChildId(firstActive.id);
    setViewMode('parent');
  };

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignora erro se sessão já expirou
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setSnapshot(null);
    setViewMode('parent');
  };

  const handleVerifyPinAndExitChildMode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    try {
      await apiFetch('/api/auth/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput })
      });
      setShowPinModal(false);
      setPinInput('');
      setViewMode('parent');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN incorreto.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-2xl bg-amber-400 mx-auto animate-pulse" />
          <p className="text-sm font-semibold text-slate-700">Carregando Rotina Mágica...</p>
        </div>
      </div>
    );
  }

  if (!token || !snapshot) {
    return (
      <AuthAndLanding
        onLogin={handleLogin}
        onRegister={handleRegister}
        onRequestPasswordReset={handleRequestPasswordReset}
        onResetPassword={handleResetPassword}
        onEnterDemoFamily={handleEnterDemoFamily}
        demoEnabled={import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO === 'true'}
      />
    );
  }

  const todayKey = getTodayDateKey();

  return (
    <>
      {viewMode === 'child' ? (
        <ChildExperience
          snapshot={snapshot}
          selectedChildId={selectedChildId}
          onSelectChild={setSelectedChildId}
          todayKey={todayKey}
          onCompleteMission={async (missionId, childId) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/missions/${missionId}/complete`,
              {
                method: 'POST',
                body: JSON.stringify({ childId, dateKey: todayKey })
              }
            );
            setSnapshot(res.snapshot);
          }}
          onRedeemReward={async (rewardId, childId) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/rewards/${rewardId}/redeem`,
              {
                method: 'POST',
                body: JSON.stringify({ childId })
              }
            );
            setSnapshot(res.snapshot);
          }}
          onRequestParentExit={() => {
            setPinInput('');
            setPinError(null);
            setShowPinModal(true);
          }}
        />
      ) : (
        <ParentDashboard
          snapshot={snapshot}
          todayKey={todayKey}
          activeTab={parentTab}
          onSelectTab={setParentTab}
          onEnterChildMode={(childId) => {
            if (childId) setSelectedChildId(childId);
            setViewMode('child');
          }}
          onLogout={handleLogout}
          onCreateChild={async (data: {
            name: string;
            birthDate?: string;
            avatarId: AvatarId;
            photoDataUrl?: string;
          }) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>('/api/children', {
              method: 'POST',
              body: JSON.stringify(data)
            });
            setSnapshot(res.snapshot);
          }}
          onUpdateChild={async (childId: string, updates: Partial<ChildProfile>) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/children/${childId}`,
              {
                method: 'PATCH',
                body: JSON.stringify(updates)
              }
            );
            setSnapshot(res.snapshot);
          }}
          onCreateMission={async (data: {
            childId: string;
            title: string;
            description: string;
            category: MissionCategory;
            icon: string;
            starsReward: number;
            daysOfWeek: DayOfWeek[];
            scheduledTime?: string;
            frequency: MissionFrequency;
            requiresApproval: boolean;
          }) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>('/api/missions', {
              method: 'POST',
              body: JSON.stringify(data)
            });
            setSnapshot(res.snapshot);
          }}
          onUpdateMission={async (missionId: string, updates: Partial<Mission>) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/missions/${missionId}`,
              {
                method: 'PATCH',
                body: JSON.stringify(updates)
              }
            );
            setSnapshot(res.snapshot);
          }}
          onReviewCompletion={async (completionId, decision, reviewNote) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/completions/${completionId}/review`,
              {
                method: 'POST',
                body: JSON.stringify({ decision, reviewNote })
              }
            );
            setSnapshot(res.snapshot);
          }}
          onCreateReward={async (data) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>('/api/rewards', {
              method: 'POST',
              body: JSON.stringify(data)
            });
            setSnapshot(res.snapshot);
          }}
          onUpdateReward={async (rewardId: string, updates: Partial<Reward>) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/rewards/${rewardId}`,
              {
                method: 'PATCH',
                body: JSON.stringify(updates)
              }
            );
            setSnapshot(res.snapshot);
          }}
          onUpdateRedemptionStatus={async (
            redemptionId: string,
            nextStatus: RedemptionStatus
          ) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              `/api/redemptions/${redemptionId}/status`,
              {
                method: 'POST',
                body: JSON.stringify({ nextStatus })
              }
            );
            setSnapshot(res.snapshot);
          }}
          onUpdateSettings={async (data) => {
            const res = await apiFetch<{ snapshot: FamilySnapshot }>(
              '/api/family/settings',
              {
                method: 'PATCH',
                body: JSON.stringify(data)
              }
            );
            setSnapshot(res.snapshot);
          }}
          onDeleteAccount={async () => {
            await apiFetch('/api/family/account', { method: 'DELETE' });
            localStorage.removeItem(TOKEN_STORAGE_KEY);
            setToken(null);
            setSnapshot(null);
          }}
          onExportData={async () => {
            const res = await fetch('/api/family/export', {
              headers: {
                Authorization: `Bearer ${token}`
              }
            });
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(err.error || 'Falha ao exportar dados da família.');
            }
            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = downloadUrl;
            anchor.download = `rotina-magica-lgpd-${snapshot.family.id}.json`;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            window.URL.revokeObjectURL(downloadUrl);
          }}
          onStartCheckout={async (cycle, idempotencyKey) => {
            const response = await fetch('/api/billing/checkout-session', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              },
              body: JSON.stringify({ cycle, idempotencyKey })
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
              return {
                configured: false,
                error: typeof data.error === 'string' ? data.error : 'Não foi possível iniciar o checkout.',
                missingEnvVars: Array.isArray(data.missingEnvVars) ? data.missingEnvVars : []
              };
            }
            return data;
          }}
          onOpenBillingPortal={async () => {
            const response = await fetch('/api/billing/customer-portal', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
              }
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
              return {
                configured: false,
                error: typeof data.error === 'string' ? data.error : 'Não foi possível abrir o portal de cobrança.'
              };
            }
            return data;
          }}
        />
      )}

      {/* Modal de Verificação de PIN Parental */}
      {showPinModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pin-dialog-title"
        >
          <div className="bg-white border border-slate-200 rounded-3xl max-w-sm w-full p-6 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-900">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h2 id="pin-dialog-title" className="text-base font-bold text-slate-900">
                  Acesso Restrito aos Responsáveis
                </h2>
                <p className="text-xs text-slate-500">
                  Digite o PIN de 4 dígitos configurado pela família
                </p>
              </div>
            </div>

            {pinError && (
              <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 p-3 rounded-xl">
                {pinError}
              </p>
            )}

            <form onSubmit={handleVerifyPinAndExitChildMode} className="space-y-4">
              <div>
                <label htmlFor="parent-pin-modal-input" className="sr-only">
                  PIN de 4 dígitos dos responsáveis
                </label>
                <input
                  id="parent-pin-modal-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoFocus
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="••••"
                  className="w-full px-4 py-3 text-center text-xl font-mono tracking-widest rounded-xl border border-slate-300 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Continuar no Modo Criança
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                >
                  Entrar no Painel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
