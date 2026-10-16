import React, { useEffect, useState, useRef } from 'react';
import {
  CheckCircle2,
  XCircle,
  Plus,
  Shield,
  Download,
  Trash2,
  KeyRound,
  Users,
  Award,
  Gift,
  History,
  Settings,
  Sparkles,
  ArrowLeft,
  AlertTriangle,
  Clock,
  Star,
  Camera,
  X,
  CreditCard,
  DollarSign,
  Pencil,
  Lock,
  BarChart3,
  Copy
} from 'lucide-react';
import type {
  AvatarId,
  DayOfWeek,
  FamilySnapshot,
  MissionCategory,
  ThemeColor,
  SupportedCurrency
} from '../domain/types.ts';
import { MISSION_CATEGORIES, PLAN_CONFIGS } from '../domain/types.ts';
import { MISSION_TEMPLATES, REWARD_TEMPLATES, ROUTINE_PACKS } from '../domain/templates.ts';
import { api } from '../api.ts';
import { getRewardIcon } from '../domain/localization.ts';
import { processChildPhoto } from '../utils/photo.ts';
import { useI18n } from '../i18n/index.ts';
import {
  formatCurrencyPrice,
  getMissionLocalContext,
  getMissionDateKey,
  hasDuplicateCompletionForDate,
  isMissionScheduledForToday
} from '../domain/rules.ts';
import {
  loadFamilyReminderSetting,
  markFamilyReminderShown,
  requestBrowserNotificationPermission,
  saveFamilyReminderSetting,
  wasFamilyReminderShown
} from '../utils/reminders.ts';

interface GuardianViewProps {
  snapshot: FamilySnapshot;
  onRefresh: (newSnapshot: FamilySnapshot) => void;
  onReturnToKidMode: () => void;
  onOpenUpgrade: () => void;
}

interface RoutineTaskCustomization {
  scheduledTime: string;
  starsReward: number;
  daysOfWeek: DayOfWeek[];
  requiresApproval: boolean;
}

const ROUTINE_DAY_OPTIONS: Array<{ value: DayOfWeek; pt: string; en: string }> = [
  { value: 0, pt: 'Dom', en: 'Sun' },
  { value: 1, pt: 'Seg', en: 'Mon' },
  { value: 2, pt: 'Ter', en: 'Tue' },
  { value: 3, pt: 'Qua', en: 'Wed' },
  { value: 4, pt: 'Qui', en: 'Thu' },
  { value: 5, pt: 'Sex', en: 'Fri' },
  { value: 6, pt: 'Sáb', en: 'Sat' }
];

export const GuardianView: React.FC<GuardianViewProps> = ({
  snapshot,
  onRefresh,
  onReturnToKidMode,
  onOpenUpgrade
}) => {
  const { lang, t } = useI18n();

  const [activeTab, setActiveTab] = useState<
    'approvals' | 'children' | 'missions' | 'rewards' | 'ledger' | 'calendar' | 'reports' | 'plans' | 'settings'
  >('approvals');
  const [calendarWeekOffset, setCalendarWeekOffset] = useState(0);
  const [remindersEnabled, setRemindersEnabled] = useState(
    () => loadFamilyReminderSetting(snapshot.family.id)
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported');
  const [memberAccessPin, setMemberAccessPin] = useState('');
  const [familyInviteUrl, setFamilyInviteUrl] = useState<string | null>(null);
  const [familyInviteExpiresAt, setFamilyInviteExpiresAt] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // New Mission Form state
  const [showAddMission, setShowAddMission] = useState(false);
  const [missionTitle, setMissionTitle] = useState('');
  const [missionDescription, setMissionDescription] = useState('');
  const [missionCategory, setMissionCategory] = useState<MissionCategory>('Higiene');
  const [missionStars, setMissionStars] = useState(5);
  const [missionDays, setMissionDays] = useState<DayOfWeek[]>([0, 1, 2, 3, 4, 5, 6]);
  const [missionRequiresApproval, setMissionRequiresApproval] = useState(true);
  const [missionChildId, setMissionChildId] = useState('all');
  const [missionScheduledTime, setMissionScheduledTime] = useState('');
  const [missionIcon, setMissionIcon] = useState('sparkles');
  const [selectedMissionTemplate, setSelectedMissionTemplate] = useState('');
  const [selectedRoutinePackId, setSelectedRoutinePackId] = useState('');
  const [routineChildId, setRoutineChildId] = useState('all');
  const [routineCustomizations, setRoutineCustomizations] = useState<Record<string, RoutineTaskCustomization>>({});

  // New Reward Form state
  const [showAddReward, setShowAddReward] = useState(false);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDescription, setRewardDescription] = useState('');
  const [rewardCost, setRewardCost] = useState(30);
  const [rewardRedemptionLimit, setRewardRedemptionLimit] = useState('');
  const [rewardIcon, setRewardIcon] = useState('🎁');
  const [selectedRewardTemplate, setSelectedRewardTemplate] = useState('');

  // Child Form state (Add / Edit)
  const [showAddChild, setShowAddChild] = useState(false);
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [childAvatar, setChildAvatar] = useState<AvatarId>('bear');
  const [childColor, setChildColor] = useState<ThemeColor>('sky');
  const [childPhotoUrl, setChildPhotoUrl] = useState<string | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit Child Profile Modal state
  const [editingChild, setEditingChild] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editAvatar, setEditAvatar] = useState<AvatarId>('bear');
  const [editColor, setEditColor] = useState<ThemeColor>('sky');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(null);
  const [editPhotoProcessing, setEditPhotoProcessing] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // Settings state
  const [newFamilyName, setNewFamilyName] = useState(snapshot.family.familyName);
  const [newGuardianName, setNewGuardianName] = useState(snapshot.family.guardianName);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [deleteAccountPassword, setDeleteAccountPassword] = useState('');
  const [deleteAccountConfirmation, setDeleteAccountConfirmation] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Currency preference for billing preview
  const [selectedCurrency, setSelectedCurrency] = useState<SupportedCurrency>('BRL');

  const pendingCompletions = snapshot.completions.filter(
    (c) => c.status === 'pending_approval'
  );
  const pendingRedemptions = snapshot.redemptions.filter(
    (r) => r.status === 'requested'
  );
  const totalPending = pendingCompletions.length + pendingRedemptions.length;

  const handleReviewCompletion = async (completionId: string, decision: 'approved' | 'rejected') => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.reviewCompletion(completionId, decision);
      onRefresh(res.snapshot);
      setSuccess(decision === 'approved' ? 'Missão aprovada com sucesso!' : 'Missão recusada.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao avaliar missão.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateRedemption = async (
    redemptionId: string,
    status: 'approved' | 'delivered' | 'rejected' | 'cancelled'
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateRedemptionStatus(redemptionId, status);
      onRefresh(res.snapshot);
      setSuccess('Status do resgate atualizado!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar resgate.');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoProcessing(true);
    setError(null);
    try {
      const compressedDataUrl = await processChildPhoto(file);
      setChildPhotoUrl(compressedDataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      setPhotoProcessing(false);
    }
  };

  const handleRemovePhoto = (childId?: string) => {
    setChildPhotoUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (childId) {
      api.updateChild(childId, { photoUrl: undefined }).then((res) => {
        onRefresh(res.snapshot);
      });
    }
  };

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createChild({
        name: childName,
        avatarId: childAvatar,
        themeColor: childColor,
        photoUrl: childPhotoUrl || undefined
      });
      onRefresh(res.snapshot);
      setShowAddChild(false);
      setChildName('');
      setChildPhotoUrl(null);
      setSuccess('Perfil infantil adicionado com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar perfil.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const enabled = loadFamilyReminderSetting(snapshot.family.id);
    setRemindersEnabled(enabled);
    setNotificationPermission(
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported'
    );
  }, [snapshot.family.id]);

  useEffect(() => {
    if (!remindersEnabled || typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const checkScheduledMissions = () => {
      const now = new Date();
      const activeChildren = snapshot.children.filter((child) => child.status === 'active');

      for (const mission of snapshot.missions) {
        if (
          mission.status !== 'active' ||
          !mission.scheduledTime ||
          !isMissionScheduledForToday(mission, now)
        ) continue;

        const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(mission.scheduledTime);
        if (!match) continue;
        const scheduledMinute = Number(match[1]) * 60 + Number(match[2]);
        const localContext = getMissionLocalContext(mission, now);
        // If a tab was suspended at the exact minute, still remind while the scheduled task remains incomplete.
        if (localContext.minutesSinceMidnight < scheduledMinute) continue;

        const targetChildren = mission.childId === 'all'
          ? activeChildren
          : activeChildren.filter((child) => child.id === mission.childId);
        const hasIncompleteChild = targetChildren.some(
          (child) => !hasDuplicateCompletionForDate(
            snapshot.completions,
            mission.id,
            child.id,
            getMissionDateKey(mission, now)
          )
        );
        if (!hasIncompleteChild || wasFamilyReminderShown(snapshot.family.id, mission.id, localContext.dateKey)) {
          continue;
        }

        try {
          const notification = new Notification(
            lang === 'en-US' ? 'Lumi has a mission for you!' : 'A Lumi tem uma missão para você!',
            {
              body: lang === 'en-US'
                ? 'A scheduled task is ready. Open Magic Routine when it is a good time for your family.'
                : 'Uma tarefa programada já está disponível. Abra a Rotina Mágica quando for um bom momento para sua família.',
              tag: `rotina-magica:${snapshot.family.id}:${localContext.dateKey}:${mission.id}`,
              icon: '/icons/lumi.svg',
              silent: true
            }
          );
          notification.onclick = () => {
            window.focus();
            notification.close();
          };
          markFamilyReminderShown(snapshot.family.id, mission.id, localContext.dateKey);
        } catch {
          // Notifications are optional. A browser/device failure must not interrupt the routine.
        }
      }
    };

    checkScheduledMissions();
    const intervalId = window.setInterval(checkScheduledMissions, 15_000);
    return () => window.clearInterval(intervalId);
  }, [remindersEnabled, snapshot.family.id, snapshot.missions, snapshot.completions, snapshot.children, lang]);

  const handleReminderToggle = (enabled: boolean) => {
    if (enabled && notificationPermission !== 'granted') {
      setRemindersEnabled(false);
      saveFamilyReminderSetting(snapshot.family.id, false);
      setError(lang === 'en-US'
        ? 'Allow browser notifications first, then enable reminders.'
        : 'Permita primeiro as notificações do navegador e depois ative os lembretes.');
      return;
    }
    setRemindersEnabled(enabled);
    saveFamilyReminderSetting(snapshot.family.id, enabled);
  };

  const handleRequestNotificationPermission = async () => {
    const permission = await requestBrowserNotificationPermission();
    setNotificationPermission(permission);
    if (permission === 'granted') {
      setRemindersEnabled(true);
      saveFamilyReminderSetting(snapshot.family.id, true);
      setError(null);
      setSuccess(lang === 'en-US'
        ? 'Reminders are enabled while Magic Routine is open.'
        : 'Lembretes ativados enquanto a Rotina Mágica estiver aberta.');
      window.setTimeout(() => setSuccess(null), 5000);
    } else if (permission === 'denied') {
      setRemindersEnabled(false);
      saveFamilyReminderSetting(snapshot.family.id, false);
      setError(lang === 'en-US'
        ? 'Browser notifications are blocked. Change the permission in your browser settings.'
        : 'As notificações estão bloqueadas. Altere a permissão nas configurações do navegador.');
    } else if (permission === 'unsupported') {
      setRemindersEnabled(false);
      saveFamilyReminderSetting(snapshot.family.id, false);
      setError(lang === 'en-US'
        ? 'This browser does not support notifications.'
        : 'Este navegador não oferece suporte a notificações.');
    }
  };

  const handleCreateFamilyInvite = async () => {
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const result = await api.createFamilyInvite(memberAccessPin);
      setFamilyInviteUrl(result.inviteUrl);
      setFamilyInviteExpiresAt(result.expiresAt);
      setMemberAccessPin('');
      setSuccess(lang === 'en-US'
        ? 'Invite link created. Share it only with the intended person; it expires in 24 hours and works once.'
        : 'Link de convite criado. Compartilhe apenas com a pessoa desejada; ele expira em 24 horas e só funciona uma vez.');
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : lang === 'en-US' ? 'Could not create the family invitation.' : 'Não foi possível criar o convite familiar.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyFamilyInvite = async () => {
    if (!familyInviteUrl) return;
    try {
      await navigator.clipboard.writeText(familyInviteUrl);
      setSuccess(lang === 'en-US' ? 'Invite link copied.' : 'Link de convite copiado.');
    } catch {
      setError(lang === 'en-US'
        ? 'Could not copy automatically. Select and copy the invite link manually.'
        : 'Não foi possível copiar automaticamente. Selecione e copie o link manualmente.');
    }
  };

  const handleRevokeFamilyMember = async (memberId: string) => {
    if (!memberAccessPin) {
      setError(lang === 'en-US'
        ? 'Enter the parental PIN before revoking access.'
        : 'Informe o PIN parental antes de remover o acesso.');
      return;
    }
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const result = await api.revokeFamilyMember(memberId, memberAccessPin);
      onRefresh(result.snapshot);
      setMemberAccessPin('');
      setSuccess(lang === 'en-US' ? 'Guardian access revoked.' : 'Acesso do responsável revogado.');
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : lang === 'en-US' ? 'Could not revoke access.' : 'Não foi possível revogar o acesso.');
    } finally {
      setLoading(false);
    }
  };

  const getRoutineCustomization = (templateId: string): RoutineTaskCustomization => {
    const configured = routineCustomizations[templateId];
    if (configured) return configured;
    const template = MISSION_TEMPLATES.find((item) => item.id === templateId);
    return {
      scheduledTime: template?.scheduledTime || '',
      starsReward: template?.starsReward ?? 5,
      daysOfWeek: template ? [...template.daysOfWeek] : [0, 1, 2, 3, 4, 5, 6],
      requiresApproval: template?.requiresApproval ?? true
    };
  };

  const updateRoutineCustomization = (
    templateId: string,
    updates: Partial<RoutineTaskCustomization>
  ) => {
    setRoutineCustomizations((current) => ({
      ...current,
      [templateId]: {
        ...getRoutineCustomization(templateId),
        ...updates
      }
    }));
  };

  const handleInstallRoutinePack = async () => {
    const routinePack = ROUTINE_PACKS.find((pack) => pack.id === selectedRoutinePackId);
    if (!routinePack) {
      setError(lang === 'en-US' ? 'Choose a routine first.' : 'Selecione uma rotina primeiro.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await api.createMissionsFromTemplates({
        templateIds: routinePack.missionTemplateIds,
        childId: routineChildId,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo',
        customizations: Object.fromEntries(
          routinePack.missionTemplateIds.map((templateId) => {
            const customization = getRoutineCustomization(templateId);
            return [templateId, {
              scheduledTime: customization.scheduledTime || null,
              starsReward: customization.starsReward,
              daysOfWeek: customization.daysOfWeek,
              requiresApproval: customization.requiresApproval
            }];
          })
        )
      });
      onRefresh(result.snapshot);

      const message = result.createdCount === 0
        ? (lang === 'en-US'
          ? `This routine is already installed. ${result.skippedCount} existing tasks were left unchanged.`
          : `Essa rotina já está instalada. ${result.skippedCount} tarefas existentes foram mantidas sem duplicação.`)
        : (lang === 'en-US'
          ? `Routine installed: ${result.createdCount} tasks added${result.skippedCount ? `, ${result.skippedCount} duplicates skipped` : ''}.`
          : `Rotina instalada: ${result.createdCount} tarefas adicionadas${result.skippedCount ? `, ${result.skippedCount} duplicadas ignoradas` : ''}.`);

      setSuccess(message);
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'en-US'
            ? 'Could not install the routine.'
            : 'Não foi possível instalar a rotina.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createMission({
        title: missionTitle,
        description: missionDescription,
        category: missionCategory,
        icon: missionIcon,
        starsReward: missionStars,
        daysOfWeek: missionDays,
        scheduledTime: missionScheduledTime || undefined,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo',
        requiresApproval: missionRequiresApproval,
        childId: missionChildId
      });
      onRefresh(res.snapshot);
      setShowAddMission(false);
      setMissionTitle('');
      setMissionDescription('');
      setMissionScheduledTime('');
      setMissionIcon('sparkles');
      setSelectedMissionTemplate('');
      setSuccess('Nova missão adicionada com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar missão.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createReward({
        title: rewardTitle,
        description: rewardDescription,
        costStars: rewardCost,
        icon: rewardIcon,
        redemptionLimit: rewardRedemptionLimit.trim() ? Number(rewardRedemptionLimit) : undefined
      });
      onRefresh(res.snapshot);
      setShowAddReward(false);
      setRewardTitle('');
      setRewardDescription('');
      setRewardRedemptionLimit('');
      setRewardIcon('🎁');
      setSelectedRewardTemplate('');
      setSuccess('Recompensa cadastrada!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar recompensa.');
    } finally {
      setLoading(false);
    }
  };

  const applyMissionTemplate = (templateId: string) => {
    setSelectedMissionTemplate(templateId);
    const template = MISSION_TEMPLATES.find((item) => item.id === templateId);
    if (!templateId || !template) {
      setMissionTitle('');
      setMissionDescription('');
      setMissionCategory('Higiene');
      setMissionStars(5);
      setMissionDays([0, 1, 2, 3, 4, 5, 6]);
      setMissionRequiresApproval(true);
      setMissionIcon('sparkles');
      setMissionScheduledTime('');
      setMissionChildId('all');
      return;
    }

    setMissionTitle(lang === 'en-US' ? template.titleEn : template.title);
    setMissionDescription(lang === 'en-US' ? template.descriptionEn : template.description);
    setMissionCategory(template.category);
    setMissionStars(template.starsReward);
    setMissionDays([...template.daysOfWeek]);
    setMissionRequiresApproval(template.requiresApproval);
    setMissionIcon(template.icon);
    setMissionScheduledTime(template.scheduledTime || '');
    setMissionChildId('all');
    setShowAddMission(true);
  };

  const applyRewardTemplate = (templateId: string) => {
    setSelectedRewardTemplate(templateId);
    setRewardRedemptionLimit('');
    const template = REWARD_TEMPLATES.find((item) => item.id === templateId);
    if (!templateId || !template) {
      setRewardTitle('');
      setRewardDescription('');
      setRewardCost(30);
      setRewardRedemptionLimit('');
      setRewardIcon('🎁');
      return;
    }

    setRewardTitle(lang === 'en-US' ? template.titleEn : template.title);
    setRewardDescription(lang === 'en-US' ? template.descriptionEn : template.description);
    setRewardCost(template.costStars);
    setRewardIcon(template.icon);
    setShowAddReward(true);
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot.permissions.canEditFamilySettings) {
      setError(lang === 'en-US'
        ? 'Only the family owner can change family settings.'
        : 'Somente o titular da família pode alterar essas configurações.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateSettings({
        familyName: newFamilyName,
        guardianName: newGuardianName,
        currentPin: currentPin || undefined,
        newPin: newPin || undefined
      });
      onRefresh(res.snapshot);
      setCurrentPin('');
      setNewPin('');
      setSuccess('Configurações salvas!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar alterações.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async () => {
    try {
      const blob = await api.exportData();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rotina-magica-export-${snapshot.family.id}.json`;
      a.click();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1_000);
    } catch (err) {
      setError('Falha ao exportar arquivo.');
    }
  };

  const handleDeleteAccount = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!snapshot.permissions.canEditFamilySettings) {
      setError(lang === 'en-US'
        ? 'Only the family owner can delete the account.'
        : 'Somente o titular da família pode excluir a conta.');
      return;
    }
    if (deleteAccountConfirmation.trim() !== snapshot.family.familyName) {
      setError(lang === 'en-US'
        ? 'Enter the exact family name to confirm deletion.'
        : 'Digite o nome exato da família para confirmar a exclusão.');
      return;
    }

    setDeletingAccount(true);
    setError(null);
    try {
      await api.deleteAccount(deleteAccountPassword, deleteAccountConfirmation);
      // The API clears the stored token only after the server confirms deletion.
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : (lang === 'en-US' ? 'The account could not be deleted safely.' : 'Não foi possível excluir a conta com segurança.'));
    } finally {
      setDeletingAccount(false);
      setDeleteAccountPassword('');
    }
  };

  const getAvatarEmoji = (avatarId: string) => {
    switch (avatarId) {
      case 'fox': return '🦊';
      case 'bear': return '🐻';
      case 'lion': return '🦁';
      case 'rabbit': return '🐰';
      case 'panda': return '🐼';
      case 'cat': return '🐱';
      case 'dog': return '🐶';
      case 'star': return '⭐';
      case 'rocket': return '🚀';
      case 'unicorn': return '🦄';
      default: return '🦊';
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Top Banner: Tablet and Mobile Optimized */}
      <div className="rounded-3xl bg-slate-800 p-5 md:p-6 text-white shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 md:h-14 md:w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-900 shadow-md">
              <Shield className="h-6 w-6 md:h-7 md:w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl md:text-2xl font-bold font-heading">
                  {t('guardianCenterTitle')}
                </h2>
                <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  {snapshot.planConfig.name}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-xl">
                {t('guardianCenterSubtitle')}
              </p>
            </div>
          </div>

          {/* Action buttons: on own row if needed on tablet */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 md:pt-0 w-full md:w-auto">
            {snapshot.planConfig.tier === 'free' && (
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 text-center"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{t('upgradePremium')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnToKidMode}
              className="w-full sm:w-auto min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 font-bold text-xs transition flex items-center justify-center gap-2 text-center"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>{t('returnToKidMode')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-700 flex items-center justify-between gap-3">
          <span className="break-words">{error}</span>
          <button onClick={() => setError(null)} className="text-xs font-bold uppercase hover:underline shrink-0 min-h-[36px] px-2">
            Fechar
          </button>
        </div>
      )}
      {success && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-medium text-emerald-700 break-words">
          {success}
        </div>
      )}

      {/* RESPONSIVE NAVIGATION TABS (Smooth horizontal scroll on mobile/tablet, 7-col grid on desktop) */}
      <div className="flex overflow-x-auto lg:grid lg:grid-cols-9 gap-1.5 p-1.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs scrollbar-none -mx-2 px-2 sm:mx-0 sm:px-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('approvals')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'approvals'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>{t('tabApprovals')}</span>
          {totalPending > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-black text-white shrink-0">
              {totalPending}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('children')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'children'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="h-3.5 w-3.5 text-sky-500 shrink-0" />
          <span>{t('tabChildren')} ({snapshot.children.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('missions')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'missions'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span>{t('tabMissions')} ({snapshot.missions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rewards')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'rewards'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Gift className="h-3.5 w-3.5 text-orange-500 shrink-0" />
          <span>{t('tabRewards')} ({snapshot.rewards.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'ledger'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <span>{t('tabLedger')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'calendar'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock className="h-3.5 w-3.5 text-sky-500 shrink-0" />
          <span>{lang === 'en-US' ? 'Calendar' : 'Calendário'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reports')
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'reports'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5 text-violet-500 shrink-0" />
          <span>{lang === 'en-US' ? 'Weekly report' : 'Relatório semanal'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('plans')
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'plans'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CreditCard className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span>Plano & Moedas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`shrink-0 lg:shrink min-h-[44px] py-2 px-3 sm:px-3.5 rounded-xl font-bold whitespace-nowrap transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'settings'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Settings className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <span>{t('tabSettings')}</span>
        </button>
      </div>

      {/* 1. APPROVALS TAB */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-800 font-heading">
              {t('pendingMissionsTitle')}
            </h3>
            <p className="text-xs text-slate-500">
              {t('pendingMissionsSubtitle')}
            </p>
          </div>

          {pendingCompletions.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
              {t('noPendingApprovals')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingCompletions.map((comp) => {
                const mission = snapshot.missions.find((m) => m.id === comp.missionId);
                const child = snapshot.children.find((c) => c.id === comp.childId);

                return (
                  <div
                    key={comp.id}
                    className="rounded-3xl border border-amber-200 bg-amber-50/50 p-5 shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                          {child ? child.name : 'Criança'}
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          {comp.dateKey}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-slate-800">
                        {mission ? mission.title : 'Missão'}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1">
                        Recompensa prometida: <span className="font-bold text-amber-600">+{comp.starsAwarded} estrelas</span>
                      </p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-amber-200/60 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleReviewCompletion(comp.id, 'approved')}
                        className="flex-1 min-h-[44px] py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{t('approveAndCredit')}</span>
                      </button>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleReviewCompletion(comp.id, 'rejected')}
                        className="min-h-[44px] py-2 px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition"
                      >
                        {t('reject')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Pending Reward Redemptions */}
          <div className="pt-6 border-t border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 font-heading mb-1">
              {t('pendingRedemptionsTitle')}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {t('pendingRedemptionsSubtitle')}
            </p>

            {pendingRedemptions.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
                {t('noPendingRedemptions')}
              </div>
            ) : (
              <div className="space-y-3">
                {pendingRedemptions.map((red) => {
                  const child = snapshot.children.find((c) => c.id === red.childId);

                  return (
                    <div
                      key={red.id}
                      className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded-md">
                            {child ? child.name : 'Criança'}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            {new Date(red.requestedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-800">
                          {red.rewardTitle}
                        </h4>
                        <p className="text-xs text-amber-600 font-bold">
                          Custo: {red.costStars} estrelas
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'approved')}
                          className="min-h-[44px] py-2 px-3.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-xs transition"
                        >
                          Aprovar
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'delivered')}
                          className="min-h-[44px] py-2 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-xs transition"
                        >
                          {t('markDelivered')}
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'rejected')}
                          className="min-h-[44px] py-2 px-3.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold text-xs transition"
                        >
                          {t('refundStars')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. CHILDREN PROFILES TAB (With Photo Upload) */}
      {activeTab === 'children' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Perfis das Crianças da Família
              </h3>
              <p className="text-xs text-slate-500">
                Limite do {snapshot.planConfig.name}: {snapshot.children.length} de {snapshot.planConfig.maxActiveChildren} perfis ativos.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddChild(!showAddChild)}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>{t('addChildBtn')}</span>
            </button>
          </div>

          {/* ADD CHILD FORM */}
          {showAddChild && (
            <form onSubmit={handleCreateChild} className="p-6 rounded-3xl bg-white border border-sky-200 shadow-md space-y-4 animate-in fade-in">
              <h4 className="text-base font-bold text-slate-800 font-heading">
                Novo Perfil Infantil
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {t('childNameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Tim"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {t('avatarLabel')}
                  </label>
                  <select
                    value={childAvatar}
                    onChange={(e) => setChildAvatar(e.target.value as AvatarId)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden bg-white"
                  >
                    <option value="fox">Raposa 🦊</option>
                    <option value="bear">Urso 🐻</option>
                    <option value="lion">Leão 🦁</option>
                    <option value="rabbit">Coelho 🐰</option>
                    <option value="panda">Panda 🐼</option>
                    <option value="cat">Gato 🐱</option>
                    <option value="dog">Cachorro 🐶</option>
                    <option value="star">Estrela ⭐</option>
                    <option value="rocket">Foguete 🚀</option>
                    <option value="unicorn">Unicórnio 🦄</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {t('themeColorLabel')}
                  </label>
                  <select
                    value={childColor}
                    onChange={(e) => setChildColor(e.target.value as ThemeColor)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden bg-white"
                  >
                    <option value="amber">Âmbar</option>
                    <option value="sky">Azul Celeste</option>
                    <option value="emerald">Verde Esmeralda</option>
                    <option value="rose">Rosa Suave</option>
                    <option value="violet">Violeta</option>
                    <option value="indigo">Índigo</option>
                  </select>
                </div>
              </div>

              {/* Photo Upload Section */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {t('photoLabel')}
                </label>
                <p className="text-[11px] text-slate-400 mb-2">
                  {t('photoHint')}
                </p>

                <div className="flex items-center gap-4">
                  {childPhotoUrl ? (
                    <div className="relative">
                      <img
                        src={childPhotoUrl}
                        alt="Pré-visualização"
                        className="h-16 w-16 rounded-2xl object-cover border-2 border-sky-400 shadow-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto()}
                        className="absolute -top-1.5 -right-1.5 rounded-full bg-rose-500 text-white p-0.5 hover:bg-rose-600 transition"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={photoProcessing}
                      className="min-h-[44px] py-2 px-3.5 rounded-xl border border-dashed border-slate-300 hover:border-sky-400 bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-2 transition"
                    >
                      <Camera className="h-4 w-4 text-slate-400" />
                      <span>{photoProcessing ? 'Processando foto...' : 'Selecionar foto do aparelho'}</span>
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddChild(false)}
                  className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading || photoProcessing}
                  className="min-h-[44px] py-2 px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md"
                >
                  {t('saveChild')}
                </button>
              </div>
            </form>
          )}

          {/* Children List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {snapshot.children.map((child) => (
              <div
                key={child.id}
                className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  {child.photoUrl ? (
                    <div className="relative">
                      <img
                        src={child.photoUrl}
                        alt={child.name}
                        className="h-16 w-16 rounded-2xl object-cover border-2 border-slate-200 shadow-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(child.id)}
                        title={t('removePhoto')}
                        className="absolute -top-1 -right-1 bg-white border border-slate-200 text-rose-500 rounded-full p-0.5 hover:bg-rose-50"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-3xl shadow-inner border border-amber-100">
                      {getAvatarEmoji(child.avatarId)}
                    </div>
                  )}

                  <div>
                    <h4 className="text-base font-bold text-slate-800">
                      {child.name}
                    </h4>
                    <span className="text-xs text-emerald-600 font-bold">
                      Perfil Ativo
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs text-slate-400">Criado em</span>
                  <div className="text-xs font-mono font-medium text-slate-600">
                    {new Date(child.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. MISSIONS TAB */}
      {activeTab === 'missions' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Missões e Hábitos Cadastrados
              </h3>
              <p className="text-xs text-slate-500">
                Limite do {snapshot.planConfig.name}: {snapshot.missions.length} de {snapshot.planConfig.maxActiveMissions} ativas.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddMission(!showAddMission)}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Missão</span>
            </button>
          </div>

          <section className="rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-base font-bold text-slate-900">
                  {lang === 'en-US' ? 'Install a complete routine' : 'Instalar uma rotina completa'}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {lang === 'en-US'
                    ? 'Choose an age group and a time of day. Missing tasks are added together, with their schedules, in one operation.'
                    : 'Escolha uma faixa etária e um período do dia. As tarefas que faltam são adicionadas juntas, com seus horários, em uma única operação.'}
                </p>
              </div>
            </div>

            {snapshot.family.planTier === 'premium' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="routine-pack">
                      {lang === 'en-US' ? 'Routine pack' : 'Rotina pronta'}
                    </label>
                    <select
                      id="routine-pack"
                      value={selectedRoutinePackId}
                      onChange={(event) => {
                        setSelectedRoutinePackId(event.target.value);
                        setRoutineCustomizations({});
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm outline-hidden focus:border-amber-500"
                    >
                      <option value="">{lang === 'en-US' ? 'Choose a routine' : 'Selecione uma rotina'}</option>
                      {ROUTINE_PACKS.map((pack) => (
                        <option key={pack.id} value={pack.id}>
                          {lang === 'en-US' ? pack.titleEn : pack.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5" htmlFor="routine-child">
                      {lang === 'en-US' ? 'Apply to' : 'Aplicar para'}
                    </label>
                    <select
                      id="routine-child"
                      value={routineChildId}
                      onChange={(event) => setRoutineChildId(event.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm outline-hidden focus:border-amber-500"
                    >
                      <option value="all">{lang === 'en-US' ? 'All children' : 'Todas as crianças'}</option>
                      {snapshot.children.filter((child) => child.status === 'active').map((child) => (
                        <option key={child.id} value={child.id}>{child.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {(() => {
                  const pack = ROUTINE_PACKS.find((item) => item.id === selectedRoutinePackId);
                  if (!pack) return null;
                  return (
                    <div className="rounded-2xl border border-amber-200/80 bg-white/80 p-3">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-amber-800">
                        <span>{lang === 'en-US' ? pack.ageLabelEn : pack.ageLabel}</span>
                        <span aria-hidden="true">•</span>
                        <span>
                          {lang === 'en-US'
                            ? ({ morning: 'Morning', 'after-school': 'After school', evening: 'Evening', weekend: 'Weekend' } as const)[pack.period]
                            : ({ morning: 'Manhã', 'after-school': 'Depois da escola', evening: 'Noite', weekend: 'Fim de semana' } as const)[pack.period]}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span>{pack.missionTemplateIds.length} {lang === 'en-US' ? 'tasks' : 'tarefas'}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {lang === 'en-US' ? pack.descriptionEn : pack.description}
                      </p>
                    </div>
                  );
                })()}

                <button
                  type="button"
                  onClick={handleInstallRoutinePack}
                  disabled={loading || !selectedRoutinePackId}
                  className="min-h-[44px] w-full sm:w-auto rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:from-amber-600 hover:to-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? (lang === 'en-US' ? 'Installing…' : 'Instalando…')
                    : (lang === 'en-US' ? 'Install routine' : 'Instalar rotina')}
                </button>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-white/80 p-4">
                <div className="flex items-start gap-2.5 text-xs text-amber-900">
                  <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {lang === 'en-US'
                      ? 'Complete routine packs for each age group are included in Family Premium.'
                      : 'Rotinas completas organizadas por idade e período do dia são um benefício do Família Premium.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="min-h-[40px] shrink-0 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600"
                >
                  {lang === 'en-US' ? 'Explore Premium' : 'Conhecer Premium'}
                </button>
              </div>
            )}
          </section>

          {showAddMission && (
            <form onSubmit={handleCreateMission} className="p-6 rounded-3xl bg-white border border-amber-200 shadow-md space-y-4 animate-in fade-in">
              <h4 className="text-base font-bold text-slate-800 font-heading">
                Criar Nova Missão
              </h4>

              {snapshot.family.planTier === 'premium' ? (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {lang === 'en-US' ? 'Ready-made Premium templates' : 'Modelo pronto da biblioteca Premium'}
                  </label>
                  <select
                    value={selectedMissionTemplate}
                    onChange={(e) => applyMissionTemplate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 text-sm focus:border-amber-500 outline-hidden"
                  >
                    <option value="">Começar do zero</option>
                    {MISSION_TEMPLATES.map((template) => (
                      <option key={template.id} value={template.id}>
                        {lang === 'en-US' ? template.titleEn : template.title}
                        {template.scheduledTime
                          ? ` • ${template.scheduledTime}`
                          : lang === 'en-US' ? ' • all day' : ' • o dia todo'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-2.5 text-xs text-amber-900">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'en-US'
                        ? 'Ready-made task templates by routine and category are included in Family Premium.'
                        : 'Biblioteca de modelos prontos por rotina e categoria disponível no Família Premium.'}
                    </span>
                  </div>
                  <button type="button" onClick={onOpenUpgrade} className="min-h-[40px] rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-600 shrink-0">
                    {lang === 'en-US' ? 'Explore Premium' : 'Conhecer Premium'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Título da Missão
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Arrumar os sapatos"
                    value={missionTitle}
                    onChange={(e) => setMissionTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Categoria
                  </label>
                  <select
                    value={missionCategory}
                    onChange={(e) => setMissionCategory(e.target.value as MissionCategory)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                  >
                    {MISSION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Descrição ou Instruções
                </label>
                <textarea
                  rows={2}
                  placeholder="Explique como a criança deve cumprir a tarefa..."
                  value={missionDescription}
                  onChange={(e) => setMissionDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Estrelas de Recompensa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={missionStars}
                    onChange={(e) => setMissionStars(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Destinado a
                  </label>
                  <select
                    value={missionChildId}
                    onChange={(e) => setMissionChildId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                  >
                    <option value="all">Todas as Crianças</option>
                    {snapshot.children.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center pt-4">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={missionRequiresApproval}
                      onChange={(e) => setMissionRequiresApproval(e.target.checked)}
                      className="h-4 w-4 rounded-sm text-amber-500 focus:ring-amber-400"
                    />
                    <span>Exigir Aprovação Parental</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'en-US' ? 'Unlock time (optional)' : 'Horário de liberação (opcional)'}
                </label>
                <input
                  type="time"
                  value={missionScheduledTime}
                  onChange={(e) => setMissionScheduledTime(e.target.value)}
                  aria-describedby="mission-schedule-help"
                  className="w-full sm:max-w-xs min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                />
                <p id="mission-schedule-help" className="mt-1 text-xs text-slate-500">
                  {lang === 'en-US'
                    ? 'Without a time, the mission is available all day. With a time, it stays locked until that time.'
                    : 'Sem horário, a missão fica disponível o dia todo. Com horário, ela permanece bloqueada até chegar a hora escolhida.'}
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMission(false)}
                  className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] py-2 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md"
                >
                  Salvar Missão
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {snapshot.missions.map((mission) => (
              <div
                key={mission.id}
                className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                      {mission.category}
                    </span>
                    <span className="text-xs font-black text-amber-600 font-mono-numbers">
                      +{mission.starsReward} ★
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-800">
                    {mission.title}
                  </h4>
                  {mission.description && (
                    <p className="text-xs text-slate-500 mt-1">
                      {mission.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {mission.requiresApproval ? 'Requer aprovação' : 'Aprovação imediata'}
                  </span>
                  <span className={`font-bold ${mission.status === 'active' ? 'text-emerald-600' : 'text-slate-400'}`}>
                    {mission.status === 'active' ? 'Ativa' : 'Pausada'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. REWARDS TAB */}
      {activeTab === 'rewards' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Catálogo de Recompensas
              </h3>
              <p className="text-xs text-slate-500">
                Prêmios que as crianças podem desbloquear com suas estrelas.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddReward(!showAddReward)}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Recompensa</span>
            </button>
          </div>

          {showAddReward && (
            <form onSubmit={handleCreateReward} className="p-6 rounded-3xl bg-white border border-orange-200 shadow-md space-y-4 animate-in fade-in">
              <h4 className="text-base font-bold text-slate-800 font-heading">
                Cadastrar Recompensa
              </h4>

              {snapshot.family.planTier === 'premium' ? (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    {lang === 'en-US' ? 'Reward template (Premium)' : 'Modelo de recompensa (Premium)'}
                  </label>
                  <select
                    value={selectedRewardTemplate}
                    onChange={(e) => applyRewardTemplate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-orange-200 bg-orange-50 text-sm focus:border-orange-500 outline-hidden"
                  >
                    <option value="">Criar recompensa personalizada</option>
                    {REWARD_TEMPLATES.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.icon} {lang === 'en-US' ? template.titleEn : template.title} • {template.costStars} {lang === 'en-US' ? 'stars' : 'estrelas'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-4">
                  <div className="flex items-start gap-2.5 text-xs text-orange-900">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'en-US'
                        ? 'The ready-made reward library is included in Family Premium.'
                        : 'A biblioteca de recompensas prontas é um benefício do Família Premium.'}
                    </span>
                  </div>
                  <button type="button" onClick={onOpenUpgrade} className="min-h-[40px] rounded-xl bg-orange-500 px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-600 shrink-0">
                    {lang === 'en-US' ? 'Explore Premium' : 'Conhecer Premium'}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Nome da Recompensa
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Noite da Pizza"
                    value={rewardTitle}
                    onChange={(e) => setRewardTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Custo em Estrelas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={rewardCost}
                    onChange={(e) => setRewardCost(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reward-redemption-limit" className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  {lang === 'en-US' ? 'Redemption limit (optional)' : 'Limite de Resgates (opcional)'}
                </label>
                <input
                  id="reward-redemption-limit"
                  type="number"
                  min={1}
                  max={1000}
                  step={1}
                  inputMode="numeric"
                  aria-describedby="reward-redemption-limit-help"
                  placeholder={lang === 'en-US' ? 'No limit' : 'Sem limite'}
                  value={rewardRedemptionLimit}
                  onChange={(e) => setRewardRedemptionLimit(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                />
                <p id="reward-redemption-limit-help" className="mt-1 text-[11px] text-slate-400">
                  {lang === 'en-US'
                    ? 'Leave blank for unlimited redemptions. Maximum 1000 per reward.'
                    : 'Deixe em branco para permitir resgates sem limite. Máximo de 1000 por recompensa.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Detalhes / Regras
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Válido para o final de semana..."
                  value={rewardDescription}
                  onChange={(e) => setRewardDescription(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddReward(false)}
                  className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[44px] py-2 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md"
                >
                  Salvar Recompensa
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {snapshot.rewards.map((reward) => (
              <div
                key={reward.id}
                className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xl" aria-hidden="true">{getRewardIcon(reward.icon)}</span>
                    <span className="font-mono-numbers font-black text-amber-600 text-sm">
                      {reward.costStars} estrelas
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-800">
                    {reward.title}
                  </h4>
                  {reward.description && (
                    <p className="text-xs text-slate-500 mt-1">
                      {reward.description}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Resgates: {reward.redemptionsCount}
                    {typeof reward.redemptionLimit === 'number' ? ` / ${reward.redemptionLimit}` : ''}
                  </span>
                  <span className={reward.available ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                    {lang === 'en-US'
                      ? (reward.available && (reward.redemptionLimit === undefined || reward.redemptionsCount < reward.redemptionLimit)
                        ? 'Available'
                        : reward.available
                          ? 'Limit reached'
                          : 'Paused')
                      : (reward.available && (reward.redemptionLimit === undefined || reward.redemptionsCount < reward.redemptionLimit)
                        ? 'Disponível'
                        : reward.available
                          ? 'Limite atingido'
                          : 'Pausado')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. AUDIT LEDGER TAB */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-bold text-slate-800 font-heading">
              Extrato Auditável de Estrelas
            </h3>
            <p className="text-xs text-slate-500">
              Registro histórico cronológico de cada estrela creditada, resgatada ou estornada.
            </p>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="divide-y divide-slate-100">
              {snapshot.transactions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Nenhuma transação registrada ainda.
                </div>
              ) : (
                snapshot.transactions.map((tx) => {
                  const child = snapshot.children.find((c) => c.id === tx.childId);
                  const isPositive = tx.amount > 0;

                  return (
                    <div
                      key={tx.id}
                      className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl font-bold font-mono text-sm ${
                            isPositive
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {isPositive ? '+' : ''}{tx.amount}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800">
                            {tx.description}
                          </div>
                          <div className="text-slate-400 text-[11px]">
                            {child ? child.name : 'Criança'} • ID: {tx.id}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-slate-400 text-[11px]">
                        {new Date(tx.createdAt).toLocaleString()}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. FAMILY WEEKLY CALENDAR */}
      {activeTab === 'calendar' && (
        <div className="space-y-5">
          {snapshot.family.planTier !== 'premium' ? (
            <section className="rounded-3xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-6 sm:p-8">
              <div className="mx-auto max-w-xl text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  {lang === 'en-US' ? 'Your family week at a glance' : 'A semana da família em um só lugar'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {lang === 'en-US'
                    ? 'Family Premium includes a seven-day calendar with scheduled tasks, responsible child profiles, time slots and earned stars.'
                    : 'O Família Premium inclui um calendário de sete dias com missões programadas, perfis responsáveis, horários e estrelas de cada tarefa.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="min-h-[44px] rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-700"
                >
                  {lang === 'en-US' ? 'Explore Premium' : 'Conhecer Premium'}
                </button>
              </div>
            </section>
          ) : (() => {
            const firstDay = new Date();
            firstDay.setHours(0, 0, 0, 0);
            firstDay.setDate(firstDay.getDate() - firstDay.getDay() + calendarWeekOffset * 7);
            const days = Array.from({ length: 7 }, (_, index) => {
              const date = new Date(firstDay);
              date.setDate(firstDay.getDate() + index);
              return date;
            });
            const activeMissions = snapshot.missions
              .filter((mission) => mission.status === 'active')
              .sort((a, b) =>
                (a.scheduledTime || '99:99').localeCompare(b.scheduledTime || '99:99') ||
                a.title.localeCompare(b.title)
              );

            return (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      {lang === 'en-US' ? 'Family weekly calendar' : 'Calendário semanal da família'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {days[0].toLocaleDateString(lang === 'en-US' ? 'en-US' : 'pt-BR', { day: '2-digit', month: 'short' })}
                      {' – '}
                      {days[6].toLocaleDateString(lang === 'en-US' ? 'en-US' : 'pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCalendarWeekOffset((offset) => offset - 1)}
                      aria-label={lang === 'en-US' ? 'Previous week' : 'Semana anterior'}
                      className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      {lang === 'en-US' ? 'Previous' : 'Anterior'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarWeekOffset(0)}
                      disabled={calendarWeekOffset === 0}
                      className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      {lang === 'en-US' ? 'This week' : 'Esta semana'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarWeekOffset((offset) => offset + 1)}
                      aria-label={lang === 'en-US' ? 'Next week' : 'Próxima semana'}
                      className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      {lang === 'en-US' ? 'Next' : 'Próxima'}
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
                  <div className="grid grid-cols-7 min-w-[980px] divide-x divide-slate-100">
                    {days.map((day) => {
                      const dayOfWeek = day.getDay() as DayOfWeek;
                      const dateKey = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
                      const isToday = dateKey === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;
                      const dayMissions = activeMissions.filter((mission) => mission.daysOfWeek.includes(dayOfWeek));

                      return (
                        <div key={dateKey} className="min-h-[260px]">
                          <div className={`sticky top-0 border-b border-slate-100 px-3 py-3 ${isToday ? 'bg-amber-50' : 'bg-slate-50'}`}>
                            <p className="text-[11px] font-bold uppercase text-slate-500">
                              {day.toLocaleDateString(lang === 'en-US' ? 'en-US' : 'pt-BR', { weekday: 'short' })}
                            </p>
                            <p className={`mt-1 text-lg font-black ${isToday ? 'text-amber-700' : 'text-slate-900'}`}>
                              {day.toLocaleDateString(lang === 'en-US' ? 'en-US' : 'pt-BR', { day: '2-digit' })}
                            </p>
                          </div>
                          <div className="space-y-2 p-2">
                            {dayMissions.length === 0 ? (
                              <p className="px-1 py-3 text-[11px] leading-relaxed text-slate-400">
                                {lang === 'en-US' ? 'No missions' : 'Sem missões'}
                              </p>
                            ) : dayMissions.map((mission) => {
                              const child = mission.childId === 'all'
                                ? null
                                : snapshot.children.find((item) => item.id === mission.childId);
                              return (
                                <div key={mission.id} className="rounded-xl border border-sky-100 bg-sky-50/70 p-2">
                                  <p className="text-[11px] font-bold leading-snug text-slate-800 break-words">
                                    {mission.title}
                                  </p>
                                  <p className="mt-1 text-[10px] font-semibold text-sky-800">
                                    {mission.scheduledTime || (lang === 'en-US' ? 'All day' : 'O dia todo')}
                                  </p>
                                  <p className="mt-1 text-[10px] text-slate-500">
                                    {child?.name || (lang === 'en-US' ? 'All children' : 'Todas as crianças')}
                                  </p>
                                  <p className="mt-1 text-[10px] font-bold text-amber-700">★ {mission.starsReward}</p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'en-US'
                    ? 'This calendar reflects the mission schedule. Times are shown as configured in each mission’s saved timezone.'
                    : 'O calendário mostra os horários conforme foram configurados no fuso salvo de cada missão.'}
                </p>
              </div>
            );
          })()}
        </div>
      )}

      {/* 7. WEEKLY FAMILY REPORT */}
      {activeTab === 'reports' && (
        <div className="space-y-5">
          {snapshot.family.planTier !== 'premium' ? (
            <section className="rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white p-6 sm:p-8">
              <div className="mx-auto max-w-xl text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                  <Lock className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  {lang === 'en-US' ? 'Your family’s weekly progress' : 'A evolução semanal da sua família'}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  {lang === 'en-US'
                    ? 'Family Premium includes a seven-day summary of completed missions, pending approvals, earned stars and habit categories.'
                    : 'O Família Premium inclui um resumo de 7 dias com missões concluídas, aprovações pendentes, estrelas ganhas e categorias de hábitos.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="min-h-[44px] rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-700"
                >
                  {lang === 'en-US' ? 'Explore Premium' : 'Conhecer Premium'}
                </button>
              </div>
            </section>
          ) : (() => {
            const reportCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
            const recentCompletions = snapshot.completions.filter(
              (completion) => new Date(completion.completedAt).getTime() >= reportCutoff
            );
            const recentTransactions = snapshot.transactions.filter(
              (transaction) =>
                new Date(transaction.createdAt).getTime() >= reportCutoff &&
                transaction.type === 'mission_reward' &&
                transaction.amount > 0
            );
            const approvedCount = recentCompletions.filter((item) => item.status === 'approved').length;
            const pendingCount = recentCompletions.filter((item) => item.status === 'pending_approval').length;
            const starsEarned = recentTransactions.reduce((total, item) => total + item.amount, 0);
            const categoryCounts = MISSION_CATEGORIES.map((category) => ({
              category,
              count: recentCompletions.filter(
                (completion) => snapshot.missions.find((mission) => mission.id === completion.missionId)?.category === category
              ).length
            })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
            const maxCategoryCount = Math.max(1, ...categoryCounts.map((item) => item.count));
            const reportRows = snapshot.children
              .filter((child) => child.status === 'active')
              .map((child) => {
                const childCompletions = recentCompletions.filter((item) => item.childId === child.id);
                const childStars = recentTransactions
                  .filter((item) => item.childId === child.id)
                  .reduce((sum, item) => sum + item.amount, 0);
                return {
                  name: child.name,
                  approved: childCompletions.filter((item) => item.status === 'approved').length,
                  pending: childCompletions.filter((item) => item.status === 'pending_approval').length,
                  rejected: childCompletions.filter((item) => item.status === 'rejected').length,
                  stars: childStars
                };
              });

            const exportCsv = () => {
              const header = ['Criança', 'Missões aprovadas', 'Pendentes', 'Recusadas', 'Estrelas ganhas'];
              const rows = reportRows.map((item) => [item.name, item.approved, item.pending, item.rejected, item.stars]);
              const escapeCsv = (value: string | number) => {
                let text = String(value);
                // Neutralize spreadsheet formulas in any string field before CSV export.
                if (typeof value === 'string' && /^[\t\r ]*[=+@-]/.test(text)) text = `'${text}`;
                return `"${text.replace(/"/g, '""')}"`;
              };
              const csv = [header, ...rows].map((row) => row.map(escapeCsv).join(';')).join('\r\n');
              const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = `rotina-magica-relatorio-${new Date().toISOString().slice(0, 10)}.csv`;
              document.body.appendChild(anchor);
              anchor.click();
              anchor.remove();
              window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
            };

            return (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      {lang === 'en-US' ? 'Family weekly report' : 'Relatório semanal da família'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {lang === 'en-US'
                        ? 'Rolling seven-day period, based on completion and star records.'
                        : 'Período móvel de sete dias, com base nos registros de conclusões e estrelas.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={exportCsv}
                    className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    {lang === 'en-US' ? 'Export CSV' : 'Exportar CSV'}
                  </button>
                </div>

                <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                  {[
                    {
                      label: lang === 'en-US' ? 'Approved missions' : 'Missões aprovadas',
                      value: approvedCount,
                      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
                      bg: 'bg-emerald-50'
                    },
                    {
                      label: lang === 'en-US' ? 'Pending approval' : 'Aguardando aprovação',
                      value: pendingCount,
                      icon: <Clock className="h-5 w-5 text-amber-600" />,
                      bg: 'bg-amber-50'
                    },
                    {
                      label: lang === 'en-US' ? 'Stars earned' : 'Estrelas ganhas',
                      value: starsEarned,
                      icon: <Star className="h-5 w-5 text-orange-500" />,
                      bg: 'bg-orange-50'
                    },
                    {
                      label: lang === 'en-US' ? 'Active children' : 'Crianças ativas',
                      value: reportRows.length,
                      icon: <Users className="h-5 w-5 text-sky-600" />,
                      bg: 'bg-sky-50'
                    }
                  ].map((card) => (
                    <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <div className={`mb-3 flex h-9 w-9 items-center justify-center rounded-xl ${card.bg}`}>
                        {card.icon}
                      </div>
                      <div className="text-2xl font-black tabular-nums text-slate-900">{card.value}</div>
                      <div className="mt-1 text-xs text-slate-500">{card.label}</div>
                    </div>
                  ))}
                </div>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
                  <h4 className="text-sm font-bold text-slate-900">
                    {lang === 'en-US' ? 'Progress by child' : 'Progresso por criança'}
                  </h4>
                  <div className="mt-4 divide-y divide-slate-100">
                    {reportRows.length === 0 ? (
                      <p className="py-5 text-sm text-slate-500">
                        {lang === 'en-US' ? 'No active child profiles yet.' : 'Ainda não existem perfis infantis ativos.'}
                      </p>
                    ) : reportRows.map((row) => (
                      <div key={row.name} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-slate-800">{row.name}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {lang === 'en-US'
                              ? `${row.approved} approved · ${row.pending} pending · ${row.rejected} rejected`
                              : `${row.approved} aprovadas · ${row.pending} pendentes · ${row.rejected} recusadas`}
                          </p>
                        </div>
                        <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                          ★ {row.stars} {lang === 'en-US' ? 'stars' : 'estrelas'}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
                  <h4 className="text-sm font-bold text-slate-900">
                    {lang === 'en-US' ? 'Habit categories' : 'Categorias de hábitos'}
                  </h4>
                  {categoryCounts.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      {lang === 'en-US' ? 'No completed missions in the last seven days yet.' : 'Ainda não há missões registradas nos últimos sete dias.'}
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {categoryCounts.map((item) => (
                        <div key={item.category}>
                          <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                            <span className="font-semibold text-slate-700">{item.category}</span>
                            <span className="tabular-nums text-slate-500">{item.count}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-violet-500 transition-all"
                              style={{ width: `${Math.round((item.count / maxCategoryCount) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            );
          })()}
        </div>
      )}

      {/* 7. PLANS & MULTI-CURRENCY TAB */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-base font-bold text-slate-800 font-heading">
                  Planos e Moedas Regionais Suportadas
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Preços claros nas moedas oficiais suportadas para famílias no Brasil e no exterior.
                </p>
              </div>

              {/* Currency Selector */}
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                {(['BRL', 'USD', 'EUR'] as SupportedCurrency[]).map((cur) => (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setSelectedCurrency(cur)}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold transition ${
                      selectedCurrency === cur
                        ? 'bg-white text-slate-800 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {cur}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {/* Free Plan Card */}
              <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Plano Atual
                  </span>
                  <h5 className="text-lg font-black text-slate-800 mt-1">
                    {PLAN_CONFIGS.free.name}
                  </h5>
                  <div className="mt-2 text-2xl font-black text-slate-900 font-mono-numbers">
                    {formatCurrencyPrice(0, selectedCurrency)}
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-slate-600">
                    <li>✓ 1 perfil infantil ativo</li>
                    <li>✓ Até 10 missões ativas simultâneas</li>
                    <li>✓ Loja de recompensas básica</li>
                  </ul>
                </div>
              </div>

              {/* Premium Plan Card */}
              <div className="p-5 rounded-2xl border-2 border-amber-400 bg-amber-50/40 flex flex-col justify-between shadow-xs">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-200/60 px-2 py-0.5 rounded-full">
                    Recomendado para Famílias
                  </span>
                  <h5 className="text-lg font-black text-slate-800 mt-1">
                    {PLAN_CONFIGS.premium.name}
                  </h5>
                  <div className="mt-2 text-2xl font-black text-amber-700 font-mono-numbers">
                    {formatCurrencyPrice(PLAN_CONFIGS.premium.prices[selectedCurrency].monthly, selectedCurrency)}
                    <span className="text-xs font-medium text-slate-500"> / mês</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 font-bold mt-0.5">
                    ou {formatCurrencyPrice(PLAN_CONFIGS.premium.prices[selectedCurrency].yearly, selectedCurrency)} / ano (33% OFF)
                  </p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-700">
                    <li>✓ Até 10 perfis de crianças ativos</li>
                    <li>✓ Até 100 missões ativas simultâneas</li>
                    <li>✓ Extrato auditável e relatórios familiares</li>
                    <li>✓ Suporte prioritário</li>
                  </ul>
                </div>

                <div className="mt-5 pt-3 border-t border-amber-200">
                  <button
                    type="button"
                    onClick={onOpenUpgrade}
                    className="w-full min-h-[44px] py-2 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs shadow-md hover:from-amber-600 hover:to-orange-600 transition"
                  >
                    {snapshot.planConfig.tier === 'premium' ? 'Plano Ativo' : 'Assinar Família Premium'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. SETTINGS & PRIVACY TAB */}
      {activeTab === 'settings' && (
        <div className="space-y-6">
          <form onSubmit={handleUpdateSettings} className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
            {!snapshot.permissions.canEditFamilySettings && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {lang === 'en-US'
                  ? 'Family identity and parental PIN can only be changed by the family owner.'
                  : 'Os dados da família e o PIN parental só podem ser alterados pelo titular da família.'}
              </p>
            )}
            <fieldset disabled={!snapshot.permissions.canEditFamilySettings} className="space-y-4 disabled:opacity-60">
            <h4 className="text-base font-bold text-slate-800 font-heading">
              Dados da Família & Segurança Parental
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Nome da Família
                </label>
                <input
                  type="text"
                  required
                  value={newFamilyName}
                  onChange={(e) => setNewFamilyName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Responsável Legal
                </label>
                <input
                  type="text"
                  required
                  value={newGuardianName}
                  onChange={(e) => setNewGuardianName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Alterar PIN Parental (4 dígitos)
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    PIN Atual
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    placeholder="PIN atual"
                    value={currentPin}
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono tracking-widest focus:border-amber-500 outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Novo PIN (4 dígitos)
                  </label>
                  <input
                    type="password"
                    maxLength={4}
                    placeholder="Novo PIN"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono tracking-widest focus:border-amber-500 outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="min-h-[44px] py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-md transition"
              >
                Salvar Configurações
              </button>
            </div>
            </fieldset>
          </form>

          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Clock className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-base font-bold text-slate-900">
                  {lang === 'en-US' ? 'Optional routine reminders' : 'Lembretes opcionais da rotina'}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {lang === 'en-US'
                    ? 'When permission is granted, the app can remind you at a mission’s scheduled time while this page is open. No remote push or background tracking is used.'
                    : 'Com sua permissão, o app pode lembrar você no horário da missão enquanto esta página estiver aberta. Não usamos notificações push remotas nem rastreamento em segundo plano.'}
                </p>
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={remindersEnabled}
                onChange={(event) => handleReminderToggle(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400"
              />
              <span className="flex-1">
                <span className="block text-sm font-bold text-slate-800">
                  {lang === 'en-US' ? 'Enable scheduled mission reminders' : 'Ativar lembretes de missões programadas'}
                </span>
                <span className="mt-1 block text-xs text-slate-500">
                  {lang === 'en-US'
                    ? 'One reminder per mission per day. You can turn this off at any time.'
                    : 'No máximo um lembrete por missão por dia. Você pode desativar quando quiser.'}
                </span>
              </span>
            </label>

            {notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={handleRequestNotificationPermission}
                disabled={notificationPermission === 'unsupported'}
                className="min-h-[44px] rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {notificationPermission === 'denied'
                  ? (lang === 'en-US' ? 'Notifications blocked in browser settings' : 'Notificações bloqueadas no navegador')
                  : notificationPermission === 'unsupported'
                    ? (lang === 'en-US' ? 'Notifications are not supported' : 'Notificações não suportadas')
                    : (lang === 'en-US' ? 'Allow browser notifications' : 'Permitir notificações no navegador')}
              </button>
            )}
            {notificationPermission === 'granted' && (
              <p className="text-xs font-semibold text-emerald-700">
                {lang === 'en-US' ? 'Browser permission granted.' : 'Permissão do navegador concedida.'}
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-sky-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <Users className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h4 className="text-base font-bold text-slate-900">
                  {lang === 'en-US' ? 'Share access with another guardian' : 'Compartilhar acesso com outro responsável'}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {lang === 'en-US'
                    ? 'Family Premium lets you invite up to two additional guardians. Each person has their own email and password and can manage the same family routines.'
                    : 'O Família Premium permite convidar até dois responsáveis adicionais. Cada pessoa terá seu próprio e-mail e senha para gerenciar as mesmas rotinas familiares.'}
                </p>
              </div>
            </div>

            {!snapshot.permissions.canEditFamilySettings ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
                {lang === 'en-US'
                  ? 'Only the family owner can invite or revoke additional guardians.'
                  : 'Somente o titular da família pode convidar ou remover outros responsáveis.'}
              </p>
            ) : snapshot.family.planTier === 'premium' ? (
              <>
                <div className="space-y-3">
                  <div>
                    <label htmlFor="family-member-pin" className="mb-1 block text-xs font-bold text-slate-700">
                      {lang === 'en-US' ? 'Confirm with parental PIN' : 'Confirme com o PIN parental'}
                    </label>
                    <input
                      id="family-member-pin"
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      value={memberAccessPin}
                      onChange={(event) => setMemberAccessPin(event.target.value.replace(/\D/g, ''))}
                      className="min-h-[44px] w-full max-w-xs rounded-xl border border-slate-200 px-3.5 py-2 font-mono tracking-widest text-sm outline-none focus:border-sky-500"
                      placeholder="••••"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateFamilyInvite}
                    disabled={loading || memberAccessPin.length !== 4 || snapshot.familyMembers.length >= 2}
                    className="min-h-[44px] rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {lang === 'en-US' ? 'Create one-time invitation link' : 'Criar link de convite único'}
                  </button>
                  {snapshot.familyMembers.length >= 2 && (
                    <p className="text-xs text-amber-700">
                      {lang === 'en-US'
                        ? 'Both additional guardian accounts are in use.'
                        : 'Os dois acessos adicionais já estão em uso.'}
                    </p>
                  )}
                </div>

                {familyInviteUrl && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                    <label htmlFor="family-invite-url" className="block text-xs font-bold text-emerald-900">
                      {lang === 'en-US' ? 'Private invitation link' : 'Link privado de convite'}
                    </label>
                    <input
                      id="family-invite-url"
                      readOnly
                      value={familyInviteUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      className="min-h-[42px] w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-700"
                    />
                    {familyInviteExpiresAt && (
                      <p className="text-[11px] text-emerald-800">
                        {lang === 'en-US' ? 'Expires: ' : 'Expira em: '}
                        {new Date(familyInviteExpiresAt).toLocaleString(lang === 'en-US' ? 'en-US' : 'pt-BR')}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyFamilyInvite}
                      className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                    >
                      <Copy className="h-4 w-4" />
                      {lang === 'en-US' ? 'Copy invitation link' : 'Copiar link de convite'}
                    </button>
                    <p className="text-[11px] leading-relaxed text-emerald-900">
                      {lang === 'en-US'
                        ? 'Anyone holding this link can accept it. Send it only to the intended guardian and close the section after sharing.'
                        : 'Quem tiver este link poderá aceitá-lo. Envie apenas ao responsável desejado e feche esta seção após compartilhar.'}
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {lang === 'en-US' ? 'Invited guardians' : 'Responsáveis convidados'}
                  </h5>
                  {snapshot.familyMembers.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {lang === 'en-US' ? 'No additional guardians have accepted an invitation yet.' : 'Nenhum responsável adicional aceitou um convite ainda.'}
                    </p>
                  ) : snapshot.familyMembers.map((member) => (
                    <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800">{member.guardianName}</p>
                        <p className="break-all text-xs text-slate-500">{member.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRevokeFamilyMember(member.id)}
                        disabled={loading || memberAccessPin.length !== 4}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {lang === 'en-US' ? 'Revoke access' : 'Revogar acesso'}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4">
                <p className="text-xs leading-relaxed text-sky-900">
                  {lang === 'en-US'
                    ? 'Additional guardian accounts are included with Family Premium.'
                    : 'O acesso de responsáveis adicionais está incluído no Família Premium.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="min-h-[40px] shrink-0 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
                >
                  {lang === 'en-US' ? 'Explore Premium' : 'Conhecer Premium'}
                </button>
              </div>
            )}
          </section>

          {/* LGPD Portability & Data Export */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div>
              <h4 className="text-base font-bold text-slate-800 font-heading flex items-center gap-2">
                <Shield className="h-5 w-5 text-emerald-600" />
                Privacidade & Portabilidade de Dados (LGPD Art. 18)
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {snapshot.permissions.canEditFamilySettings
                  ? 'Você pode exportar os dados registrados da família em formato aberto (.JSON).'
                  : lang === 'en-US'
                    ? 'The complete family data export is available only to the family owner.'
                    : 'A exportação completa dos dados da família está disponível somente para o titular.'}
              </p>
            </div>

            {snapshot.permissions.canEditFamilySettings && (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleExportData}
                  className="min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 font-bold text-xs text-slate-700 flex items-center justify-center gap-2 transition"
                >
                  <Download className="h-4 w-4" />
                  <span>{lang === 'en-US' ? 'Export Family Data (JSON)' : 'Exportar Dados da Família (JSON)'}</span>
                </button>
              </div>
            )}
          </div>

          {snapshot.permissions.canEditFamilySettings && (
            <section className="rounded-3xl border border-rose-200 bg-rose-50/50 p-6 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-rose-900">
                    {lang === 'en-US' ? 'Permanently delete family account' : 'Excluir permanentemente a conta familiar'}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-rose-800">
                    {lang === 'en-US'
                      ? 'This permanently removes family profiles, routines, star history, rewards and invited guardian access. An active Stripe subscription must be cancelled first. If cancellation cannot be confirmed, your data will be preserved.'
                      : 'Esta ação apaga permanentemente perfis, rotinas, extrato de estrelas, recompensas e acessos de responsáveis convidados. Uma assinatura Stripe ativa precisa ser cancelada primeiro. Se o cancelamento não for confirmado, seus dados serão preservados.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleDeleteAccount} className="space-y-3">
                <div>
                  <label htmlFor="delete-account-password" className="mb-1 block text-xs font-bold text-rose-900">
                    {lang === 'en-US' ? 'Current account password' : 'Senha atual da conta'}
                  </label>
                  <input
                    id="delete-account-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={deleteAccountPassword}
                    onChange={(event) => setDeleteAccountPassword(event.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm outline-hidden focus:border-rose-500"
                  />
                </div>
                <div>
                  <label htmlFor="delete-account-confirmation" className="mb-1 block text-xs font-bold text-rose-900">
                    {lang === 'en-US'
                      ? `Type the exact family name: ${snapshot.family.familyName}`
                      : `Digite exatamente o nome da família: ${snapshot.family.familyName}`}
                  </label>
                  <input
                    id="delete-account-confirmation"
                    type="text"
                    autoComplete="off"
                    required
                    value={deleteAccountConfirmation}
                    onChange={(event) => setDeleteAccountConfirmation(event.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm outline-hidden focus:border-rose-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={deletingAccount || loading || !deleteAccountPassword || deleteAccountConfirmation.trim() !== snapshot.family.familyName}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <Trash2 className="h-4 w-4" />
                  {deletingAccount
                    ? (lang === 'en-US' ? 'Deleting account…' : 'Excluindo conta…')
                    : (lang === 'en-US' ? 'Delete account permanently' : 'Excluir conta permanentemente')}
                </button>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
