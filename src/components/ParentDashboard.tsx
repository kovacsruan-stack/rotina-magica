import React, { useEffect, useRef, useState } from 'react';
import { isSafeStripeCheckoutUrl, isSafeStripePortalUrl } from '../domain/billing';
import {
  Check,
  Crown,
  Download,
  FileText,
  Gift,
  History,
  ImagePlus,
  ListChecks,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X
} from 'lucide-react';
import {
  AvatarId,
  ChildProfile,
  DayOfWeek,
  DAYS_OF_WEEK,
  FamilySnapshot,
  Mission,
  MISSION_CATEGORIES,
  MissionCategory,
  MissionFrequency,
  PLAN_CONFIGS,
  RedemptionStatus,
  Reward
} from '../domain/types';
import {
  calculateChildStarBalance,
  canActivateChildProfile,
  canActivateMission,
  translateRedemptionStatus
} from '../domain/rules';
import { AVATAR_OPTIONS, MascotAvatar } from './MascotAvatar';
import { DynamicIcon, MISSION_ICON_OPTIONS, REWARD_ICON_OPTIONS } from './MissionIcon';

const MAX_CHILD_PHOTO_DATA_URL_LENGTH = 174_000;

function optimizeChildPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Escolha uma foto JPG, PNG ou WebP.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('A foto original deve ter até 8 MB.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (image.naturalWidth < 1 || image.naturalHeight < 1) {
        reject(new Error('A imagem escolhida não tem dimensões válidas.'));
        return;
      }
      const maxDimension = 360;
      const ratio = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Não foi possível processar a foto neste dispositivo.'));
        return;
      }
      try {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      } catch {
        reject(new Error('Não foi possível processar a foto neste dispositivo.'));
        return;
      }
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Não foi possível otimizar a foto.'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Não foi possível ler a foto.'));
        reader.onload = () => {
          const result = reader.result;
          if (typeof result !== 'string' || result.length > MAX_CHILD_PHOTO_DATA_URL_LENGTH) {
            reject(new Error('A foto ficou grande mesmo após a otimização. Escolha outra imagem mais simples.'));
            return;
          }
          resolve(result);
        };
        reader.readAsDataURL(blob);
      }, 'image/jpeg', 0.76);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível abrir essa imagem. Escolha outro arquivo.'));
    };
    image.src = objectUrl;
  });
}

export type ParentTab =
  | 'overview'
  | 'children'
  | 'missions'
  | 'rewards'
  | 'history'
  | 'plans'
  | 'settings';

interface ParentDashboardProps {
  snapshot: FamilySnapshot;
  todayKey: string;
  activeTab: ParentTab;
  onSelectTab: (tab: ParentTab) => void;
  onEnterChildMode: (childId?: string) => void;
  onLogout: () => Promise<void>;
  onCreateChild: (data: {
    name: string;
    birthDate?: string;
    avatarId: AvatarId;
    photoDataUrl?: string;
  }) => Promise<void>;
  onUpdateChild: (childId: string, updates: Partial<ChildProfile>) => Promise<void>;
  onCreateMission: (data: {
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
  }) => Promise<void>;
  onUpdateMission: (missionId: string, updates: Partial<Mission>) => Promise<void>;
  onReviewCompletion: (
    completionId: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string
  ) => Promise<void>;
  onCreateReward: (data: {
    title: string;
    description: string;
    icon: string;
    costStars: number;
    authorizedChildId: string;
    redemptionLimit?: number;
  }) => Promise<void>;
  onUpdateReward: (rewardId: string, updates: Partial<Reward>) => Promise<void>;
  onUpdateRedemptionStatus: (
    redemptionId: string,
    nextStatus: RedemptionStatus
  ) => Promise<void>;
  onUpdateSettings: (data: {
    familyName: string;
    guardianName: string;
    currentPin?: string;
    newPin?: string;
  }) => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onExportData?: () => Promise<void>;
  onStartCheckout: (cycle: 'monthly' | 'yearly', idempotencyKey: string) => Promise<{
    configured: boolean;
    url?: string;
    sessionId?: string;
    error?: string;
    missingEnvVars?: string[];
  }>;
  onOpenBillingPortal: () => Promise<{ configured: boolean; url?: string; error?: string }>;
}

export function ParentDashboard({
  snapshot,
  todayKey,
  activeTab,
  onSelectTab,
  onEnterChildMode,
  onLogout,
  onCreateChild,
  onUpdateChild,
  onCreateMission,
  onUpdateMission,
  onReviewCompletion,
  onCreateReward,
  onUpdateReward,
  onUpdateRedemptionStatus,
  onUpdateSettings,
  onDeleteAccount,
  onExportData,
  onStartCheckout,
  onOpenBillingPortal
}: ParentDashboardProps) {
  const [language, setLanguage] = useState<'pt-BR' | 'en'>(() => localStorage.getItem('rotina_magica_language') === 'en' ? 'en' : 'pt-BR');
  const isEnglish = language === 'en';
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  const handleTabChange = (tab: ParentTab) => {
    setBannerError(null);
    setBannerSuccess(null);
    onSelectTab(tab);
  };

  // Estado do formulário de Perfil Infantil
  const [childName, setChildName] = useState('');
  const [childBirthDate, setChildBirthDate] = useState('');
  const [childAvatar, setChildAvatar] = useState<AvatarId>('fox');
  const [childPhotoDataUrl, setChildPhotoDataUrl] = useState('');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [editingChildId, setEditingChildId] = useState<string | null>(null);

  // Estado do formulário de Missão
  const [missionTitle, setMissionTitle] = useState('');
  const [missionDesc, setMissionDesc] = useState('');
  const [missionCategory, setMissionCategory] = useState<MissionCategory>('Higiene');
  const [missionIcon, setMissionIcon] = useState('sparkles');
  const [missionStars, setMissionStars] = useState(10);
  const [missionChildId, setMissionChildId] = useState('all');
  const [missionTime, setMissionTime] = useState('08:00');
  const [missionFrequency, setMissionFrequency] = useState<MissionFrequency>('daily');
  const [missionRequiresApproval, setMissionRequiresApproval] = useState(false);
  const [missionDays, setMissionDays] = useState<DayOfWeek[]>(
    DAYS_OF_WEEK.map((d) => d.id)
  );
  const [missionFilterCategory, setMissionFilterCategory] = useState<string>('all');

  // Estado do formulário de Recompensa
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [rewardIcon, setRewardIcon] = useState('gift');
  const [rewardCost, setRewardCost] = useState(25);
  const [rewardChildId, setRewardChildId] = useState('all');
  const [rewardLimit, setRewardLimit] = useState('');

  // Estado de Configurações, PIN Parental e Assinatura
  const [settingsFamilyName, setSettingsFamilyName] = useState(snapshot.family.familyName);
  const [settingsGuardianName, setSettingsGuardianName] = useState(snapshot.family.guardianName);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmDeleteText, setConfirmDeleteText] = useState('');
  const [billingFeedback, setBillingFeedback] = useState<{
    message: string;
    missingVars?: string[];
  } | null>(() => {
    if (window.location.pathname === '/billing/success' && new URLSearchParams(window.location.search).has('session_id')) {
      return { message: 'Retorno do checkout recebido. O plano Premium só será ativado após a confirmação do webhook Stripe.' };
    }
    if (window.location.pathname === '/billing/cancelled') {
      return { message: 'Checkout cancelado. Nenhuma nova assinatura foi ativada.' };
    }
    return null;
  });

  const [checkoutPending, setCheckoutPending] = useState(false);
  const checkoutIdempotencyKeys = useRef<Partial<Record<'monthly' | 'yearly', string>>>({});
  const checkoutLock = useRef(false);

  const [billingPortalPending, setBillingPortalPending] = useState(false);
  const billingPortalLock = useRef(false);

  const handleOpenBillingPortal = async () => {
    if (billingPortalLock.current) return;
    billingPortalLock.current = true;
    setBillingPortalPending(true);
    setBillingFeedback(null);
    try {
      const result = await onOpenBillingPortal();
      if (!result.configured) {
        setBillingFeedback({ message: result.error || 'Não foi possível abrir o portal de cobrança.' });
        return;
      }
      if (!isSafeStripePortalUrl(result.url)) {
        setBillingFeedback({ message: 'O endereço do portal não pertence ao Stripe. Por segurança, não abrimos o endereço.' });
        return;
      }
      window.location.assign(result.url);
    } catch {
      setBillingFeedback({ message: 'Não foi possível abrir o portal de cobrança. Tente novamente.' });
    } finally {
      billingPortalLock.current = false;
      setBillingPortalPending(false);
    }
  };

  const handleStartCheckout = async (cycle: 'monthly' | 'yearly') => {
    if (checkoutLock.current) return;
    checkoutLock.current = true;
    setCheckoutPending(true);
    setBillingFeedback(null);
    try {
      const idempotencyKey = checkoutIdempotencyKeys.current[cycle] ?? crypto.randomUUID();
      checkoutIdempotencyKeys.current[cycle] = idempotencyKey;
      const result = await onStartCheckout(cycle, idempotencyKey);
      if (!result.configured) {
        setBillingFeedback({
          message: result.error || 'Stripe não configurado.',
          missingVars: result.missingEnvVars
        });
        return;
      }
      if (!result.url) {
        setBillingFeedback({ message: 'O servidor não retornou o link seguro de checkout. Tente novamente.' });
        return;
      }
      if (!isSafeStripeCheckoutUrl(result.url)) {
        setBillingFeedback({ message: 'O link de checkout não pertence ao Stripe. Por segurança, não abrimos o endereço.' });
        return;
      }
      window.location.assign(result.url);
    } catch {
      setBillingFeedback({ message: 'Não foi possível iniciar o checkout. Verifique sua conexão e tente novamente.' });
    } finally {
      checkoutLock.current = false;
      setCheckoutPending(false);
    }
  };

  const activeChildren = snapshot.children.filter((c) => c.status === 'active');
  const activeMissions = snapshot.missions.filter((m) => m.status === 'active');
  const pendingCompletions = snapshot.completions.filter(
    (c) => c.status === 'pending_approval'
  );
  const pendingRedemptions = snapshot.redemptions.filter(
    (r) => r.status === 'requested' || r.status === 'approved'
  );

  const totalFamilyStars = activeChildren.reduce(
    (acc, child) =>
      acc + calculateChildStarBalance(snapshot.transactions, child.id, snapshot.family.id),
    0
  );

  const childLimitStatus = canActivateChildProfile(
    snapshot.children,
    snapshot.family.id,
    snapshot.family.planTier
  );
  const missionLimitStatus = canActivateMission(
    snapshot.missions,
    snapshot.family.id,
    snapshot.family.planTier
  );

  const clearFeedback = () => {
    setBannerError(null);
    setBannerSuccess(null);
  };

  const handleChildSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    try {
      if (editingChildId) {
        await onUpdateChild(editingChildId, {
          name: childName,
          birthDate: childBirthDate || undefined,
          avatarId: childAvatar,
          photoDataUrl: childPhotoDataUrl
        });
        setBannerSuccess('Perfil infantil atualizado com sucesso.');
        setEditingChildId(null);
      } else {
        await onCreateChild({
          name: childName,
          birthDate: childBirthDate || undefined,
          avatarId: childAvatar,
          photoDataUrl: childPhotoDataUrl || undefined
        });
        setBannerSuccess('Novo perfil infantil cadastrado com sucesso.');
      }
      setChildName('');
      setChildBirthDate('');
      setChildPhotoDataUrl('');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Erro ao salvar perfil infantil.');
    }
  };

  const handleMissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    try {
      await onCreateMission({
        childId: missionChildId,
        title: missionTitle,
        description: missionDesc,
        category: missionCategory,
        icon: missionIcon,
        starsReward: Number(missionStars),
        daysOfWeek: missionDays,
        scheduledTime: missionTime || undefined,
        frequency: missionFrequency,
        requiresApproval: missionRequiresApproval
      });
      setMissionTitle('');
      setMissionDesc('');
      setBannerSuccess(isEnglish ? 'Mission added to the family routine!' : 'Missão adicionada à rotina da família!');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : (isEnglish ? 'Error creating mission.' : 'Erro ao criar missão.'));
    }
  };

  const handleRewardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    try {
      await onCreateReward({
        title: rewardTitle,
        description: rewardDesc,
        icon: rewardIcon,
        costStars: Number(rewardCost),
        authorizedChildId: rewardChildId,
        redemptionLimit: rewardLimit ? Number(rewardLimit) : undefined
      });
      setRewardTitle('');
      setRewardDesc('');
      setRewardLimit('');
      setBannerSuccess(isEnglish ? 'Reward added to the family catalog!' : 'Recompensa cadastrada no catálogo da família!');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Erro ao cadastrar recompensa.');
    }
  };

  const toggleMissionDay = (day: DayOfWeek) => {
    setMissionDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const filteredMissions =
    missionFilterCategory === 'all'
      ? snapshot.missions
      : snapshot.missions.filter((m) => m.category === missionFilterCategory);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zonas */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-6 py-3 sm:py-4">
        <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              handleTabChange('overview');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            Rotina Mágica
          </a>

          <div className="flex items-center gap-2">
            <label htmlFor="parent-language" className="sr-only">Language / Idioma</label>
            <select id="parent-language" aria-label="Language / Idioma" value={language} onChange={(e) => { const next = e.target.value === 'en' ? 'en' : 'pt-BR'; setLanguage(next); localStorage.setItem('rotina_magica_language', next); }} className="min-h-10 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"><option value="pt-BR">🇧🇷 PT</option><option value="en">🇺🇸 EN</option></select>
          </div>
          <nav
            className="hidden xl:flex items-center gap-4 2xl:gap-6 text-sm font-medium text-slate-600"
            aria-label="Navegação Principal dos Responsáveis"
          >
            <button
              type="button"
              onClick={() => handleTabChange('overview')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === 'overview'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {isEnglish ? "Overview" : "Visão Geral"}
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('children')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === 'children'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {isEnglish ? "Child Profiles" : "Perfis Infantis"}
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('missions')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === 'missions'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {isEnglish ? "Routines & Missions" : "Rotinas e Missões"}
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('rewards')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === 'rewards'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {isEnglish ? "Rewards" : "Recompensas"}
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('plans')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === 'plans'
                  ? 'border-slate-900 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              Planos e Conta
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onEnterChildMode(activeChildren[0]?.id)}
              className="px-4 py-2.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isEnglish ? 'Open Child Mode' : 'Abrir Modo Criança'}
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Principal: Sidebar + Conteúdo */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8">
        {/* Sidebar Administrativa */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <p className="text-xs text-slate-500">{isEnglish ? 'Family Account' : 'Conta Familiar'}</p>
              <h2 className="text-base font-bold text-slate-900 truncate">
                {snapshot.family.familyName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                {isEnglish ? 'Guardian:' : 'Responsável:'} {snapshot.family.guardianName}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1.5">
              <div className="flex items-center justify-between">
                <span>{isEnglish ? 'Current plan' : 'Plano atual'}</span>
                <span className="font-semibold text-slate-900">
                  {snapshot.planConfig.name}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{isEnglish ? "Active profiles" : "Perfis ativos"}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {childLimitStatus.currentCount} / {childLimitStatus.maxAllowed}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>{isEnglish ? "Active missions" : "Missões ativas"}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {missionLimitStatus.currentCount} / {missionLimitStatus.maxAllowed}
                </span>
              </div>
            </div>

            <nav className="pt-3 border-t border-slate-100 flex flex-col gap-1" aria-label="Menu Lateral">
              <button
                type="button"
                onClick={() => handleTabChange('overview')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'overview'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4" />
                  {isEnglish ? 'Overview & Approvals' : 'Resumo e Aprovações'}
                </span>
                {(pendingCompletions.length > 0 || pendingRedemptions.length > 0) && (
                  <span className="tabular-nums">
                    ({pendingCompletions.length + pendingRedemptions.length})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('children')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'children'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Users className="w-4 h-4" />
                  {isEnglish ? "Child Profiles" : "Perfis Infantis"}
                </span>
                <span className="tabular-nums">{snapshot.children.length}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('missions')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'missions'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ListChecks className="w-4 h-4" />
                  {isEnglish ? "Routines & Missions" : "Rotinas e Missões"}
                </span>
                <span className="tabular-nums">{activeMissions.length}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('rewards')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'rewards'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Gift className="w-4 h-4" />
                  {isEnglish ? 'Rewards & Redemptions' : 'Recompensas e Resgates'}
                </span>
                <span className="tabular-nums">{snapshot.rewards.length}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('history')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'history'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <History className="w-4 h-4" />
                  {isEnglish ? 'Star Ledger' : 'Extrato de Estrelas'}
                </span>
                <span className="tabular-nums">{snapshot.transactions.length}</span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('plans')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'plans'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Crown className="w-4 h-4" />
                  {isEnglish ? 'Plan & Subscription' : 'Plano e Assinatura'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange('settings')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  activeTab === 'settings'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="w-4 h-4" />
                  {isEnglish ? 'Security & Privacy' : 'Segurança e Privacidade'}
                </span>
              </button>
            </nav>

            <div className="pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                {isEnglish ? 'Log out' : 'Encerrar Sessão'}
              </button>
            </div>
          </div>
        </aside>

        {/* Área de Conteúdo */}
        <main className="lg:col-span-9 space-y-6">
          {bannerError && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm font-medium text-rose-900 flex items-center justify-between"
            >
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="text-xs font-semibold underline ml-4 whitespace-nowrap"
              >
                Fechar
              </button>
            </div>
          )}

          {bannerSuccess && (
            <div
              role="status"
              className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-sm font-medium text-emerald-900 flex items-center justify-between"
            >
              <span>{bannerSuccess}</span>
              <button
                type="button"
                onClick={() => setBannerSuccess(null)}
                className="text-xs font-semibold underline ml-4 whitespace-nowrap"
              >
                Fechar
              </button>
            </div>
          )}

          {/* =================================================================
              ABA: VISÃO GERAL E APROVAÇÕES
          ================================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <section className="parent-dashboard-hero overflow-hidden rounded-3xl bg-slate-900 p-4 sm:p-6 lg:p-7 text-white shadow-lg shadow-slate-900/10">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
                  <div className="flex min-w-0 items-start gap-3 sm:gap-4">
                    <div className="mt-0.5 flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950">
                      <ShieldCheck className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] text-amber-300">
                        {isEnglish ? 'Parent & Guardian Area' : 'Área dos Pais e Responsáveis'}
                      </p>
                      <h1 className="mt-1 text-xl sm:text-2xl font-bold leading-tight font-display text-white">
                        {isEnglish ? 'Manage your family routine' : 'Gerencie a rotina da sua família'}
                      </h1>
                      <p className="mt-1.5 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-300">
                        {isEnglish
                          ? 'Review completed missions, approve stars and manage rewards in one place.'
                          : 'Revise tarefas concluídas, aprove estrelas e acompanhe os resgates em um só lugar.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
                    <div className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-amber-200">
                      <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{snapshot.planConfig.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabChange('plans')}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300"
                    >
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {snapshot.family.planTier === 'premium'
                        ? (isEnglish ? 'Manage plan' : 'Gerenciar plano')
                        : (isEnglish ? 'Explore Premium' : 'Conhecer Premium')}
                    </button>
                    <button
                      type="button"
                      disabled={activeChildren.length === 0}
                      onClick={() => onEnterChildMode(activeChildren[0]?.id)}
                      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isEnglish ? 'Open Child Mode' : 'Voltar ao Modo Criança'}
                    </button>
                  </div>
                </div>
              </section>

              {/* 4 Indicadores Reais Persistidos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs text-slate-500">{isEnglish ? "Active Children" : "Crianças Ativas"}</span>
                  <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {activeChildren.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Limite do plano: {childLimitStatus.maxAllowed}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs text-slate-500">{isEnglish ? "Active Missions" : "Missões Ativas"}</span>
                  <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {activeMissions.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Limite do plano: {missionLimitStatus.maxAllowed}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs text-slate-500">{isEnglish ? "Awaiting Approval" : "Aguardando Aprovação"}</span>
                  <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
                    {pendingCompletions.length + pendingRedemptions.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {pendingCompletions.length} missões · {pendingRedemptions.length} resgates
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <span className="text-xs text-slate-500">Saldo Total de Estrelas</span>
                  <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {totalFamilyStars}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Calculado via extrato auditável
                  </p>
                </div>
              </div>

              {/* Fila de Aprovação de Missões */}
              <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 font-display">
                      Missões Pendentes de Aprovação
                    </h2>
                    <p className="text-xs text-slate-500">
                      Confirme que a criança realizou a tarefa para liberar as estrelas correspondentes.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {pendingCompletions.length} pendente(s)
                  </span>
                </div>

                {pendingCompletions.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    Nenhuma missão aguardando aprovação no momento.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {pendingCompletions.map((comp) => {
                      const child = snapshot.children.find((c) => c.id === comp.childId);
                      const mission = snapshot.missions.find((m) => m.id === comp.missionId);
                      return (
                        <div
                          key={comp.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3">
                            {child && <MascotAvatar avatarId={child.avatarId} size="sm" photoDataUrl={child.photoDataUrl} />}
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {mission ? mission.title : 'Missão'}
                              </p>
                              <p className="text-xs text-slate-500 tabular-nums">
                                Concluída por {child ? child.name : 'Criança'} · Data: {comp.dateKey} · Recompensa: +{comp.starsAwarded} estrelas
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                clearFeedback();
                                try {
                                  await onReviewCompletion(comp.id, 'approved');
                                  setBannerSuccess(
                                    isEnglish ? `Mission approved! +${comp.starsAwarded} stars credited to ${child?.name || 'the child'}.` : `Missão aprovada! +${comp.starsAwarded} estrelas creditadas para ${child?.name || 'a criança'}.`
                                  );
                                } catch (err) {
                                  setBannerError(
                                    err instanceof Error ? err.message : 'Erro ao aprovar missão.'
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              Aprovar (+{comp.starsAwarded} estrelas)
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                clearFeedback();
                                try {
                                  await onReviewCompletion(comp.id, 'rejected');
                                  setBannerSuccess(isEnglish ? 'Mission marked as not completed.' : 'Missão marcada como não concluída.');
                                } catch (err) {
                                  setBannerError(
                                    err instanceof Error ? err.message : 'Erro ao recusar missão.'
                                  );
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                              Recusar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Resumo por Criança e Progresso */}
              <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-slate-900 font-display">
                    Acompanhamento por Perfil Infantil
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleTabChange('children')}
                    className="text-xs font-semibold text-slate-700 hover:text-slate-900 underline"
                  >
                    Gerenciar perfis
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeChildren.map((child) => {
                    const balance = calculateChildStarBalance(
                      snapshot.transactions,
                      child.id,
                      snapshot.family.id
                    );
                    const approvedTotal = snapshot.completions.filter(
                      (c) => c.childId === child.id && c.status === 'approved'
                    ).length;

                    return (
                      <div
                        key={child.id}
                        className="border border-slate-200 rounded-2xl p-5 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4">
                          <MascotAvatar avatarId={child.avatarId} size="lg" photoDataUrl={child.photoDataUrl} />
                          <div>
                            <h3 className="text-base font-bold text-slate-900">{child.name}</h3>
                            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                              {balance} estrelas em saldo · {approvedTotal} missões aprovadas
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onEnterChildMode(child.id)}
                          className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          Ver Visão de {child.name}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* =================================================================
              ABA: PERFIS INFANTIS
          ================================================================== */}
          {activeTab === 'children' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  {isEnglish ? "Child Profiles" : "Perfis Infantis"}
                </h1>
                <p className="text-sm text-slate-600">
                  Cadastre, personalize o mascote ou arquive perfis. Coletamos apenas apelido e data de nascimento opcional para proteger a privacidade infantil (LGPD).
                </p>
              </div>

              {/* Aviso de limite comercial */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Uso do {snapshot.planConfig.name}: {childLimitStatus.currentCount} de{' '}
                    {childLimitStatus.maxAllowed} perfil(is) ativo(s)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {childLimitStatus.allowed
                      ? 'Você pode adicionar mais perfis infantis ativos.'
                      : 'Limite de perfis ativos do Plano Gratuito atingido. Arquive o perfil atual ou conheça o Plano Família Premium.'}
                  </p>
                </div>
                {!childLimitStatus.allowed && (
                  <button
                    type="button"
                    onClick={() => handleTabChange('plans')}
                    className="px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-semibold hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    Ver Plano Premium
                  </button>
                )}
              </div>

              {/* Formulário de Cadastro / Edição */}
              <form
                onSubmit={handleChildSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5"
              >
                <h2 className="text-base font-bold text-slate-900">
                  {editingChildId ? 'Editar Perfil Infantil' : 'Novo Perfil Infantil'}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="child-name-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nome ou Apelido da Criança *
                    </label>
                    <input
                      id="child-name-input"
                      type="text"
                      required
                      value={childName}
                      onChange={(e) => setChildName(e.target.value)}
                      placeholder="Ex.: Léo, Sofia, Bento"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="child-birth-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Data de Nascimento (Opcional)
                    </label>
                    <input
                      id="child-birth-input"
                      type="date"
                      value={childBirthDate}
                      onChange={(e) => setChildBirthDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/50 p-4 sm:p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <MascotAvatar avatarId={childAvatar} size="xl" photoDataUrl={childPhotoDataUrl || undefined} className="shadow-sm" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <label htmlFor="child-photo-input" className="flex items-center gap-2 text-sm font-bold text-slate-900">
                          <ImagePlus className="w-4 h-4 text-amber-600" />
                          Foto da criança (opcional)
                        </label>
                        <p className="text-xs text-slate-600 mt-1">
                          A foto aparece no perfil e no modo criança. Apenas o responsável deve enviar uma foto autorizada; ela é opcional, fica nos dados da família e pode ser removida a qualquer momento.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          id="child-photo-input"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={async (event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = '';
                            if (!file) return;
                            setPhotoProcessing(true);
                            clearFeedback();
                            try {
                              setChildPhotoDataUrl(await optimizeChildPhoto(file));
                              setBannerSuccess('Foto otimizada. Salve o perfil para aplicar a alteração.');
                            } catch (err) {
                              setBannerError(err instanceof Error ? err.message : 'Não foi possível processar a foto.');
                            } finally {
                              setPhotoProcessing(false);
                            }
                          }}
                          disabled={photoProcessing}
                          className="block w-full min-w-0 max-w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-800 hover:file:bg-amber-100"
                        />
                        {childPhotoDataUrl && (
                          <button type="button" onClick={() => setChildPhotoDataUrl('')} className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                            Remover foto
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        JPG, PNG ou WebP. A imagem será redimensionada para manter o app leve; evite fotos que mostrem dados pessoais ao fundo.
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">
                    Escolha o Mascote Companheiro
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {AVATAR_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setChildAvatar(opt.id)}
                        className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                          childAvatar === opt.id
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <MascotAvatar avatarId={opt.id} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">{opt.label}</p>
                          <p className="text-[11px] text-slate-500 truncate">{opt.description}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={photoProcessing}
                    className="min-h-11 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer disabled:cursor-wait disabled:opacity-60"
                  >
                    {photoProcessing
                      ? 'Processando foto…'
                      : editingChildId ? 'Salvar Alterações' : 'Cadastrar Perfil Infantil'}
                  </button>
                  {editingChildId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingChildId(null);
                        setChildName('');
                        setChildBirthDate('');
                        setChildPhotoDataUrl('');
                        setChildAvatar('fox');
                      }}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Cancelar Edição
                    </button>
                  )}
                </div>
              </form>

              {/* Lista de Perfis */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Perfis Cadastrados ({snapshot.children.length})
                </h2>
                <div className="divide-y divide-slate-100">
                  {snapshot.children.map((child) => {
                    const balance = calculateChildStarBalance(
                      snapshot.transactions,
                      child.id,
                      snapshot.family.id
                    );
                    return (
                      <div
                        key={child.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-4">
                          <MascotAvatar avatarId={child.avatarId} size="md" photoDataUrl={child.photoDataUrl} />
                          <div>
                            <p className="text-sm font-bold text-slate-900">{child.name}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              Estado: {child.status === 'active' ? 'Ativo' : 'Arquivado'} · Saldo:{' '}
                              {balance} estrelas
                              {child.birthDate ? ` · Nascimento: ${child.birthDate}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingChildId(child.id);
                              setChildName(child.name);
                              setChildBirthDate(child.birthDate || '');
                              setChildAvatar(child.avatarId);
                              setChildPhotoDataUrl(child.photoDataUrl || '');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Editar {child.name}
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              clearFeedback();
                              try {
                                const nextStatus =
                                  child.status === 'active' ? 'archived' : 'active';
                                await onUpdateChild(child.id, { status: nextStatus });
                                setBannerSuccess(
                                  `Perfil de ${child.name} ${
                                    nextStatus === 'active' ? 'reativado' : 'arquivado'
                                  }.`
                                );
                              } catch (err) {
                                setBannerError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Erro ao alterar estado do perfil.'
                                );
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            {child.status === 'active'
                              ? `Arquivar ${child.name}`
                              : `Reativar ${child.name}`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              ABA: ROTINAS E MISSÕES
          ================================================================== */}
          {activeTab === 'missions' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 font-display">
                    {isEnglish ? "Routines & Missions" : "Rotinas e Missões"}
                  </h1>
                  <p className="text-sm text-slate-600">
                    Crie missões diárias ou semanais, defina o valor em estrelas e se exigem validação dos responsáveis.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-600">
                  Ativas: {missionLimitStatus.currentCount} / {missionLimitStatus.maxAllowed}
                </span>
              </div>

              {/* Formulário de Nova Missão */}
              <form
                onSubmit={handleMissionSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5"
              >
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Criar Nova Missão
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="mission-title"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Título da Missão *
                    </label>
                    <input
                      id="mission-title"
                      type="text"
                      required
                      value={missionTitle}
                      onChange={(e) => setMissionTitle(e.target.value)}
                      placeholder="Ex.: Guardar o material escolar na mochila"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mission-category"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isEnglish ? "Category" : "Categoria"}
                    </label>
                    <select
                      id="mission-category"
                      value={missionCategory}
                      onChange={(e) => setMissionCategory(e.target.value as MissionCategory)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-slate-900"
                    >
                      {MISSION_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="mission-desc"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Instruções Amigáveis para a Criança
                  </label>
                  <input
                    id="mission-desc"
                    type="text"
                    value={missionDesc}
                    onChange={(e) => setMissionDesc(e.target.value)}
                    placeholder="Ex.: Conferir se o estojo e o caderno estão prontos para amanhã."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="mission-stars"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Recompensa (Estrelas) *
                    </label>
                    <input
                      id="mission-stars"
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={missionStars}
                      onChange={(e) => setMissionStars(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mission-time"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Horário Sugerido
                    </label>
                    <input
                      id="mission-time"
                      type="time"
                      value={missionTime}
                      onChange={(e) => setMissionTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mission-child"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Perfil Associado
                    </label>
                    <select
                      id="mission-child"
                      value={missionChildId}
                      onChange={(e) => setMissionChildId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-slate-900"
                    >
                      <option value="all">{isEnglish ? "All children" : "Todas as crianças"}</option>
                      {activeChildren.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="mission-icon"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Ícone Ilustrativo
                    </label>
                    <select
                      id="mission-icon"
                      value={missionIcon}
                      onChange={(e) => setMissionIcon(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:border-slate-900"
                    >
                      {MISSION_ICON_OPTIONS.map((ic) => (
                        <option key={ic.id} value={ic.id}>
                          {ic.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Dias da semana e aprovação */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-2">
                      Dias da Semana
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {DAYS_OF_WEEK.map((d) => {
                        const active = missionDays.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => toggleMissionDay(d.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {d.short}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={missionRequiresApproval}
                      onChange={(e) => setMissionRequiresApproval(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-slate-900"
                    />
                    Exigir aprovação dos responsáveis antes de liberar estrelas
                  </label>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Adicionar Missão à Rotina
                </button>
              </form>

              {/* Filtro interativo de categorias */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setMissionFilterCategory('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    missionFilterCategory === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todas ({snapshot.missions.length})
                </button>
                {MISSION_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMissionFilterCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      missionFilterCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Lista de Missões */}
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {filteredMissions.map((mission) => (
                  <div
                    key={mission.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
                        <DynamicIcon name={mission.icon} className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{mission.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {mission.category} · +{mission.starsReward} estrelas ·{' '}
                          {mission.scheduledTime || 'Sem horário fixo'} ·{' '}
                          {mission.requiresApproval ? 'Com aprovação' : 'Crédito automático'} · Estado:{' '}
                          {mission.status === 'active' ? 'Ativa' : 'Pausada'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          clearFeedback();
                          try {
                            const nextStatus = mission.status === 'active' ? 'paused' : 'active';
                            await onUpdateMission(mission.id, { status: nextStatus });
                            setBannerSuccess(
                              `Missão "${mission.title}" ${
                                nextStatus === 'active' ? 'ativada' : 'pausada'
                              }.`
                            );
                          } catch (err) {
                            setBannerError(
                              err instanceof Error ? err.message : 'Erro ao atualizar missão.'
                            );
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {mission.status === 'active' ? 'Pausar' : 'Ativar'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =================================================================
              ABA: RECOMPENSAS E RESGATES
          ================================================================== */}
          {activeTab === 'rewards' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  Recompensas e Solicitações de Resgate
                </h1>
                <p className="text-sm text-slate-600">
                  Configure recompensas educativas e aprove ou cancele solicitações. Se um resgate for recusado ou cancelado, as estrelas voltam automaticamente ao saldo da criança.
                </p>
              </div>

              {/* Solicitações de Resgate */}
              <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">
                  Solicitações de Resgate ({snapshot.redemptions.length})
                </h2>

                {snapshot.redemptions.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Nenhuma solicitação de resgate realizada até o momento.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {snapshot.redemptions.map((red) => {
                      const child = snapshot.children.find((c) => c.id === red.childId);
                      return (
                        <div
                          key={red.id}
                          className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900">{red.rewardTitle}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              Criança: {child?.name || 'Perfil'} · Custo: {red.costStars} estrelas ·
                              Estado atual: {translateRedemptionStatus(red.status)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            {red.status === 'requested' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onUpdateRedemptionStatus(red.id, 'approved')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
                                >
                                  {isEnglish ? "Approve" : "Aprovar"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpdateRedemptionStatus(red.id, 'delivered')}
                                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                                >
                                  Marcar Entregue
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpdateRedemptionStatus(red.id, 'rejected')}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                                >
                                  Recusar (Estornar)
                                </button>
                              </>
                            )}
                            {red.status === 'approved' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onUpdateRedemptionStatus(red.id, 'delivered')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
                                >
                                  Confirmar Entrega
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onUpdateRedemptionStatus(red.id, 'canceled')}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                                >
                                  Cancelar (Estornar)
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Formulário de Nova Recompensa */}
              <form
                onSubmit={handleRewardSubmit}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Cadastrar Nova Recompensa
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="reward-title"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nome da Recompensa *
                    </label>
                    <input
                      id="reward-title"
                      type="text"
                      required
                      value={rewardTitle}
                      onChange={(e) => setRewardTitle(e.target.value)}
                      placeholder="Ex.: Escolher o jogo de tabuleiro de sábado"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reward-cost"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Custo em Estrelas *
                    </label>
                    <input
                      id="reward-cost"
                      type="number"
                      min={1}
                      max={1000}
                      required
                      value={rewardCost}
                      onChange={(e) => setRewardCost(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="reward-icon"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Ícone
                    </label>
                    <select
                      id="reward-icon"
                      value={rewardIcon}
                      onChange={(e) => setRewardIcon(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {REWARD_ICON_OPTIONS.map((ic) => (
                        <option key={ic.id} value={ic.id}>
                          {ic.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="reward-child"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Perfil Autorizado
                    </label>
                    <select
                      id="reward-child"
                      value={rewardChildId}
                      onChange={(e) => setRewardChildId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="all">{isEnglish ? "All children" : "Todas as crianças"}</option>
                      {activeChildren.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="reward-limit"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Limite de Resgates (Opcional)
                    </label>
                    <input
                      id="reward-limit"
                      type="number"
                      min={1}
                      value={rewardLimit}
                      onChange={(e) => setRewardLimit(e.target.value)}
                      placeholder="Ilimitado"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reward-desc"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {isEnglish ? "Description" : "Descrição"}
                  </label>
                  <input
                    id="reward-desc"
                    type="text"
                    value={rewardDesc}
                    onChange={(e) => setRewardDesc(e.target.value)}
                    placeholder="Detalhes combinados com a criança"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Adicionar Recompensa
                </button>
              </form>

              {/* Catálogo Existente */}
              <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {snapshot.rewards.map((rew) => (
                  <div
                    key={rew.id}
                    className="p-5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
                        <DynamicIcon name={rew.icon} className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{rew.title}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {rew.costStars} estrelas · Resgates feitos: {rew.redemptionsCount}
                          {rew.redemptionLimit ? ` / ${rew.redemptionLimit}` : ''} ·{' '}
                          {rew.available ? 'Disponível' : 'Pausada'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateReward(rew.id, { available: !rew.available })
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {rew.available ? 'Pausar' : 'Disponibilizar'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =================================================================
              ABA: EXTRATO DE ESTRELAS AUDITÁVEL
          ================================================================== */}
          {activeTab === 'history' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  Histórico e Extrato de Estrelas
                </h1>
                <p className="text-sm text-slate-600">
                  Registro imutável de todas as estrelas ganhas, resgatadas ou estornadas na família.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">{isEnglish ? "Operation Description" : "Descrição da Operação"}</th>
                      <th className="py-3 px-4">{isEnglish ? "Child" : "Criança"}</th>
                      <th className="py-3 px-4">Data</th>
                      <th className="py-3 px-4 text-right">{isEnglish ? "Stars" : "Estrelas"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {snapshot.transactions.map((tx) => {
                      const child = snapshot.children.find((c) => c.id === tx.childId);
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-medium text-slate-900">
                            {tx.description}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">
                            {child ? child.name : 'Perfil'}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500 font-mono tabular-nums">
                            {tx.createdAt.slice(0, 10)}
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right font-mono tabular-nums font-bold ${
                              tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =================================================================
              ABA: PLANOS E MONETIZAÇÃO
          ================================================================== */}
          {activeTab === 'plans' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  Planos e Assinatura Familiar
                </h1>
                <p className="text-sm text-slate-600">
                  Limites validados no servidor. Conforme as regras de transparência e segurança, não simulamos pagamentos aprovados sem o provedor Stripe configurado.
                </p>
              </div>

              {billingFeedback && (
                <div
                  role="status"
                  className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-2"
                >
                  <p className="text-sm font-bold text-amber-950">
                    Status da Integração Stripe (Modo de Teste / Produção)
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {billingFeedback.message}
                  </p>
                  {billingFeedback.missingVars && billingFeedback.missingVars.length > 0 && (
                    <p className="text-xs font-mono text-amber-950 pt-1">
                      Variáveis pendentes no servidor: {billingFeedback.missingVars.join(', ')}
                    </p>
                  )}
                </div>
              )}

              {snapshot.billingPortalAvailable && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={billingPortalPending}
                    onClick={() => { void handleOpenBillingPortal(); }}
                    className="py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 disabled:cursor-wait"
                  >
                    {billingPortalPending ? 'Abrindo portal...' : 'Gerenciar assinatura no Stripe'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Plano Gratuito */}
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-500">
                      {PLAN_CONFIGS.free.targetAudience}
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 font-display">
                      {PLAN_CONFIGS.free.name}
                    </h2>
                    <p className="text-3xl font-bold text-slate-900 tabular-nums">
                      R$ 0,00 <span className="text-xs font-normal text-slate-500">/ sempre</span>
                    </p>
                    <ul className="space-y-2 pt-3 text-xs text-slate-700">
                      {PLAN_CONFIGS.free.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-100">
                    <span className="block w-full py-2.5 text-center rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
                      {snapshot.family.planTier === 'free'
                        ? 'Plano Atual da Família'
                        : 'Incluído'}
                    </span>
                  </div>
                </div>

                {/* Plano Família Premium */}
                <div className="bg-white border-2 border-slate-900 rounded-2xl p-4 sm:p-6 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-amber-700">
                      {PLAN_CONFIGS.premium.targetAudience}
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 font-display">
                      {PLAN_CONFIGS.premium.name}
                    </h2>
                    <div className="flex items-baseline gap-3">
                      <p className="text-3xl font-bold text-slate-900 tabular-nums">
                        R$ 14,90 <span className="text-xs font-normal text-slate-500">/ mês</span>
                      </p>
                      <span className="text-xs text-slate-500 tabular-nums">
                        ou R$ 119,90 / ano
                      </span>
                    </div>
                    <ul className="space-y-2 pt-3 text-xs text-slate-700">
                      {PLAN_CONFIGS.premium.features.map((feat) => (
                        <li key={feat} className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      disabled={checkoutPending}
                      onClick={() => { void handleStartCheckout('monthly'); }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    >
                      Assinar Mensal (R$ 14,90)
                    </button>
                    <button
                      type="button"
                      disabled={checkoutPending}
                      onClick={() => { void handleStartCheckout('yearly'); }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 text-slate-950 text-xs font-semibold hover:bg-amber-300 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                    >
                      Assinar Anual (R$ 119,90)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =================================================================
              ABA: SEGURANÇA, PRIVACIDADE E DADOS (LGPD)
          ================================================================== */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 font-display">
                  Segurança, PIN Parental e Privacidade (LGPD)
                </h1>
                <p className="text-sm text-slate-600">
                  Configure o PIN que protege o retorno da área infantil com hash criptográfico e gerencie a retenção ou exclusão definitiva dos dados da família.
                </p>
              </div>

              {snapshot.family.parentPinResetRequired && (
                <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                  <p className="font-bold">{isEnglish ? "PIN Reset Required" : "Redefinição de PIN necessária"}</p>
                  <p className="mt-1">{isEnglish ? "For security, this account has no known valid PIN. Set a new 4-digit PIN below. Since you signed in with your password, you do not need to enter the old PIN." : "Por segurança, esta conta não tem um PIN válido conhecido. Defina um novo PIN de 4 dígitos abaixo. Como você já entrou com sua senha, não será necessário informar o PIN antigo."}</p>
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  clearFeedback();
                  try {
                    await onUpdateSettings({
                      familyName: settingsFamilyName,
                      guardianName: settingsGuardianName,
                      currentPin: currentPin || undefined,
                      newPin: newPin || undefined
                    });
                    setBannerSuccess(isEnglish ? 'Security settings saved successfully!' : 'Configurações de segurança salvas com sucesso!');
                    setCurrentPin('');
                    setNewPin('');
                  } catch (err) {
                    setBannerError(
                      err instanceof Error ? err.message : 'Erro ao salvar configurações.'
                    );
                  }
                }}
                className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5"
              >
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Dados da Família e Atualização de PIN
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="set-family-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nome da Família
                    </label>
                    <input
                      id="set-family-name"
                      type="text"
                      required
                      value={settingsFamilyName}
                      onChange={(e) => setSettingsFamilyName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="set-guardian-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Nome do Responsável
                    </label>
                    <input
                      id="set-guardian-name"
                      type="text"
                      required
                      value={settingsGuardianName}
                      onChange={(e) => setSettingsGuardianName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-slate-900 mb-2">Alterar PIN Parental</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="set-cur-pin"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        PIN Atual (Necessário apenas para alterar)
                      </label>
                      <input
                        id="set-cur-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={currentPin}
                        onChange={(e) => setCurrentPin(e.target.value)}
                        placeholder="••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="set-new-pin"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Novo PIN Parental (4 dígitos)
                      </label>
                      <input
                        id="set-new-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={newPin}
                        onChange={(e) => setNewPin(e.target.value)}
                        placeholder="••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Salvar Configurações
                </button>
              </form>

              {/* Portabilidade de Dados e Privacidade LGPD */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-indigo-600" />
                    Privacidade e Portabilidade de Dados (LGPD Art. 18)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018), os responsáveis legais têm direito à portabilidade completa de todos os dados da família, perfis infantis, missões e histórico auditável de estrelas.
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs text-slate-700">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>{isEnglish ? "Child Data Protection Commitment (LGPD, Article 14)" : "Compromisso de Proteção à Criança (Art. 14 da LGPD)"}</span>
                  </div>
                  <p className="leading-relaxed">
                    Os dados das crianças são tratados com sigilo rigoroso no núcleo familiar sob consentimento do responsável. O Rotina Mágica não monetiza dados, não rastreia comportamento para anunciantes e não expõe dados publicamente.
                  </p>
                </div>

                {onExportData && (
                  <div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await onExportData();
                          setBannerSuccess('Arquivo de portabilidade LGPD (JSON) baixado com sucesso!');
                        } catch (err) {
                          setBannerError(err instanceof Error ? err.message : 'Erro ao exportar dados.');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Baixar Relatório Completo de Dados (JSON)
                    </button>
                  </div>
                )}
              </div>

              {/* Exclusão de Conta e Dados */}
              <div className="bg-white border border-rose-200 rounded-2xl p-4 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-rose-900 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" />
                  Exclusão Definitiva de Conta e Dados Infantis
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Em conformidade com a proteção de dados infantis (LGPD), você pode excluir permanentemente sua conta familiar, perfis infantis, missões e histórico de estrelas a qualquer momento.
                </p>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    value={confirmDeleteText}
                    onChange={(e) => setConfirmDeleteText(e.target.value)}
                    placeholder='Digite "EXCLUIR" para confirmar'
                    aria-label="Confirmação para excluir conta"
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                  <button
                    type="button"
                    disabled={confirmDeleteText !== 'EXCLUIR'}
                    onClick={onDeleteAccount}
                    className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 disabled:opacity-40 cursor-pointer"
                  >
                    Excluir Conta e Todos os Dados
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
