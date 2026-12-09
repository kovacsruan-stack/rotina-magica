import React, { useState, useRef } from 'react';
import {
  CheckCircle2,
  Plus,
  Shield,
  Download,
  Trash2,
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
  Pencil,
  Pause,
  Play,
  Sliders
} from 'lucide-react';
import type {
  AvatarId,
  DayOfWeek,
  FamilySnapshot,
  MissionCategory,
  ThemeColor,
  SupportedCurrency,
  ChildProfile,
  Mission,
  Reward
} from '../domain/types.ts';
import { MISSION_CATEGORIES, PLAN_CONFIGS } from '../domain/types.ts';
import { api } from '../api.ts';
import { processChildPhoto } from '../utils/photo.ts';
import { useI18n, useCurrency, useAccessibility } from '../i18n/index.ts';
import { formatCurrencyPrice, calculateChildStarBalance } from '../domain/rules.ts';
import { RoutineTemplatesModal } from './RoutineTemplatesModal.tsx';

interface GuardianViewProps {
  snapshot: FamilySnapshot;
  onRefresh: (newSnapshot: FamilySnapshot) => void;
  onReturnToKidMode: () => void;
  onOpenUpgrade: () => void;
  onAccountDeleted?: () => void;
}

export const GuardianView: React.FC<GuardianViewProps> = ({
  snapshot,
  onRefresh,
  onReturnToKidMode,
  onOpenUpgrade,
  onAccountDeleted
}) => {
  const { lang, t } = useI18n();
  const { currency } = useCurrency();
  const { reducedMotion, setReducedMotion } = useAccessibility();

  const [activeTab, setActiveTab] = useState<
    'approvals' | 'children' | 'missions' | 'rewards' | 'ledger' | 'reports' | 'plans' | 'settings'
  >('approvals');
  const [pointsChildFilter, setPointsChildFilter] = useState<string>('all');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Review note modal/input state
  const [reviewNote, setReviewNote] = useState<Record<string, string>>({});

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

  // Edit Mission Modal state
  const [editingMission, setEditingMission] = useState<Mission | null>(null);
  const [editMissionTitle, setEditMissionTitle] = useState('');
  const [editMissionDescription, setEditMissionDescription] = useState('');
  const [editMissionCategory, setEditMissionCategory] = useState<MissionCategory>('Higiene');
  const [editMissionStars, setEditMissionStars] = useState(5);
  const [editMissionDays, setEditMissionDays] = useState<DayOfWeek[]>([0, 1, 2, 3, 4, 5, 6]);
  const [editMissionRequiresApproval, setEditMissionRequiresApproval] = useState(true);
  const [editMissionChildId, setEditMissionChildId] = useState('all');
  const [editMissionScheduledTime, setEditMissionScheduledTime] = useState('');

  // New Reward Form state
  const [showAddReward, setShowAddReward] = useState(false);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDescription, setRewardDescription] = useState('');
  const [rewardCost, setRewardCost] = useState(30);
  const [rewardChildId, setRewardChildId] = useState('all');
  const [rewardLimit, setRewardLimit] = useState<number | ''>('');

  // Edit Reward Modal state
  const [editingReward, setEditingReward] = useState<Reward | null>(null);
  const [editRewardTitle, setEditRewardTitle] = useState('');
  const [editRewardDescription, setEditRewardDescription] = useState('');
  const [editRewardCost, setEditRewardCost] = useState(30);
  const [editRewardChildId, setEditRewardChildId] = useState('all');
  const [editRewardLimit, setEditRewardLimit] = useState<number | ''>('');

  // Child Form state (Add)
  const [showAddChild, setShowAddChild] = useState(false);
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [childAvatar, setChildAvatar] = useState<AvatarId>('bear');
  const [childColor, setChildColor] = useState<ThemeColor>('sky');
  const [childPhotoUrl, setChildPhotoUrl] = useState<string | null>(null);
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edit Child Profile Modal state
  const [editingChild, setEditingChild] = useState<ChildProfile | null>(null);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState('');
  const [editAvatar, setEditAvatar] = useState<AvatarId>('bear');
  const [editColor, setEditColor] = useState<ThemeColor>('sky');
  const [editPhotoUrl, setEditPhotoUrl] = useState<string | null>(null);
  const [editPhotoProcessing, setEditPhotoProcessing] = useState(false);
  const editFileInputRef = useRef<HTMLInputElement>(null);

  // Manual Star Adjustment Form state
  const [showAdjustStars, setShowAdjustStars] = useState(false);
  const [adjustChildId, setAdjustChildId] = useState(snapshot.children[0]?.id || '');
  const [adjustAmount, setAdjustAmount] = useState<number>(10);
  const [adjustDescription, setAdjustDescription] = useState('');

  // Ledger Filter state
  const [ledgerChildFilter, setLedgerChildFilter] = useState('all');

  // Settings state
  const [newFamilyName, setNewFamilyName] = useState(snapshot.family.familyName);
  const [newGuardianName, setNewGuardianName] = useState(snapshot.family.guardianName);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [deleteConfirmationWord, setDeleteConfirmationWord] = useState('');
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);

  // Filter pending approvals
  const pendingCompletions = snapshot.completions.filter(
    (c) => c.status === 'pending_approval'
  );
  const pendingRedemptions = snapshot.redemptions.filter(
    (r) => r.status === 'requested'
  );
  const approvedRedemptions = snapshot.redemptions.filter(
    (r) => r.status === 'approved'
  );
  const totalPending = pendingCompletions.length + pendingRedemptions.length;

  // Family KPI stats
  const totalFamilyStars = snapshot.children.reduce(
    (acc, c) => acc + calculateChildStarBalance(snapshot.transactions, c.id, snapshot.family.id),
    0
  );
  const todayDateKey = new Date().toISOString().slice(0, 10);
  const completedTodayCount = snapshot.completions.filter(
    (c) => c.dateKey === todayDateKey && c.status === 'approved'
  ).length;

  // Weekly report uses the local calendar week (Monday through Sunday).
  const reportWeekStart = new Date();
  reportWeekStart.setHours(0, 0, 0, 0);
  reportWeekStart.setDate(reportWeekStart.getDate() - ((reportWeekStart.getDay() + 6) % 7));
  const reportDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(reportWeekStart); date.setDate(reportWeekStart.getDate() + index);
    const dateKey = date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
    const approved = snapshot.completions.filter((c) => c.dateKey === dateKey && c.status === 'approved');
    const pending = snapshot.completions.filter((c) => c.dateKey === dateKey && c.status === 'pending_approval');
    return { date, dateKey, label: date.toLocaleDateString(lang === 'pt-BR' ? 'pt-BR' : 'en-US', { weekday: 'short', day: '2-digit' }), approved: approved.length, pending: pending.length, stars: approved.reduce((sum, c) => sum + c.starsAwarded, 0) };
  });
  const reportApprovedTotal = reportDays.reduce((sum, day) => sum + day.approved, 0);
  const reportPendingTotal = reportDays.reduce((sum, day) => sum + day.pending, 0);
  const reportStarsTotal = reportDays.reduce((sum, day) => sum + day.stars, 0);
  const previousWeekKeys = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(reportWeekStart);
    date.setDate(reportWeekStart.getDate() - 7 + index);
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  });
  const previousWeekApproved = snapshot.completions.filter((c) => previousWeekKeys.includes(c.dateKey) && c.status === 'approved').length;
  const weeklyChange = reportApprovedTotal - previousWeekApproved;
  const reportChildRows = snapshot.children.map((child) => {
    const records = snapshot.completions.filter((c) => c.childId === child.id && reportDays.some((day) => day.dateKey === c.dateKey));
    const approved = records.filter((c) => c.status === 'approved');
    return { child, approved: approved.length, pending: records.filter((c) => c.status === 'pending_approval').length, rejected: records.filter((c) => c.status === 'rejected').length, stars: approved.reduce((sum, c) => sum + c.starsAwarded, 0) };
  });
  const handlePrintWeeklyReport = () => {
    const popup = window.open('', '_blank', 'noopener,noreferrer,width=900,height=700');
    if (!popup) {
      setError(lang === 'pt-BR' ? 'Permita pop-ups para gerar o relatório em PDF.' : 'Allow pop-ups to generate the PDF report.');
      return;
    }
    const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>\"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' })[char] || char);
    const childRows = reportChildRows.map((row) => `<tr><td>${escapeHtml(row.child.name)}</td><td>${row.approved}</td><td>${row.pending}</td><td>${row.rejected}</td><td>${row.stars}</td></tr>`).join('');
    const dayRows = reportDays.map((day) => `<tr><td>${escapeHtml(day.label)}</td><td>${day.dateKey}</td><td>${day.approved}</td><td>${day.pending}</td><td>${day.stars}</td></tr>`).join('');
    popup.document.write(`<!doctype html><html lang="${lang === 'pt-BR' ? 'pt-BR' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(snapshot.family.familyName)} - ${lang === 'pt-BR' ? 'Relatório semanal' : 'Weekly report'}</title><style>body{font:14px/1.5 Arial,sans-serif;color:#172033;max-width:900px;margin:32px auto;padding:0 24px}h1{font-size:24px;margin-bottom:4px}h2{font-size:17px;margin:28px 0 8px}.muted{color:#64748b}.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:22px 0}.metric{border:1px solid #cbd5e1;border-radius:10px;padding:14px}.metric strong{display:block;font-size:25px}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:left;border-bottom:1px solid #e2e8f0;padding:9px 8px}th{background:#f1f5f9;font-size:12px}@media print{body{margin:0;max-width:none}.no-print{display:none}.metric{break-inside:avoid}h2{break-after:avoid}}</style></head><body><h1>${escapeHtml(snapshot.family.familyName)}</h1><div class="muted">${lang === 'pt-BR' ? 'Relatório semanal da família' : 'Family weekly report'} · ${reportDays[0].dateKey} — ${reportDays[6].dateKey}</div><div class="metrics"><div class="metric">${lang === 'pt-BR' ? 'Tarefas aprovadas' : 'Approved tasks'}<strong>${reportApprovedTotal}</strong></div><div class="metric">${lang === 'pt-BR' ? 'Pendentes' : 'Pending'}<strong>${reportPendingTotal}</strong></div><div class="metric">${lang === 'pt-BR' ? 'Estrelas conquistadas' : 'Stars earned'}<strong>${reportStarsTotal}</strong></div></div><h2>${lang === 'pt-BR' ? 'Resumo por criança' : 'Summary by child'}</h2><table><thead><tr><th>${lang === 'pt-BR' ? 'Criança' : 'Child'}</th><th>${lang === 'pt-BR' ? 'Aprovadas' : 'Approved'}</th><th>${lang === 'pt-BR' ? 'Pendentes' : 'Pending'}</th><th>${lang === 'pt-BR' ? 'Recusadas' : 'Rejected'}</th><th>${lang === 'pt-BR' ? 'Estrelas' : 'Stars'}</th></tr></thead><tbody>${childRows || `<tr><td colspan="5">${lang === 'pt-BR' ? 'Nenhuma criança cadastrada.' : 'No children registered.'}</td></tr>`}</tbody></table><h2>${lang === 'pt-BR' ? 'Atividade por dia' : 'Daily activity'}</h2><table><thead><tr><th>${lang === 'pt-BR' ? 'Dia' : 'Day'}</th><th>${lang === 'pt-BR' ? 'Data' : 'Date'}</th><th>${lang === 'pt-BR' ? 'Aprovadas' : 'Approved'}</th><th>${lang === 'pt-BR' ? 'Pendentes' : 'Pending'}</th><th>${lang === 'pt-BR' ? 'Estrelas' : 'Stars'}</th></tr></thead><tbody>${dayRows}</tbody></table><p class="muted">${lang === 'pt-BR' ? 'Gerado pelo Rotina Mágica. Use Imprimir → Salvar como PDF no navegador.' : 'Generated by Rotina Mágica. Use Print → Save as PDF in your browser.'}</p><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`);
    popup.document.close();
  };

  const handleExportWeeklyReport = () => {
    const rows = [['Relatório semanal', snapshot.family.familyName], ['Período', reportDays[0].dateKey + ' a ' + reportDays[6].dateKey], [], ['Criança', 'Aprovadas', 'Pendentes', 'Recusadas', 'Estrelas'], ...reportChildRows.map((r) => [r.child.name, String(r.approved), String(r.pending), String(r.rejected), String(r.stars)]), [], ['Dia', 'Data', 'Aprovadas', 'Pendentes', 'Estrelas'], ...reportDays.map((d) => [d.label, d.dateKey, String(d.approved), String(d.pending), String(d.stars)])];
    const csv = '\uFEFF' + rows.map((row) => row.map((cell) => {
      const value = String(cell ?? '');
      const safe = /^[=+@\-\t\r]/.test(value) ? "'" + value : value;
      return '"' + safe.replace(/"/g, '""') + '"';
    }).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = 'rotina-magica-relatorio-' + reportDays[0].dateKey + '.csv';
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  };
  // Days of week metadata
  const daysOfWeekLabels = [
    { day: 0 as DayOfWeek, label: 'Dom' },
    { day: 1 as DayOfWeek, label: 'Seg' },
    { day: 2 as DayOfWeek, label: 'Ter' },
    { day: 3 as DayOfWeek, label: 'Qua' },
    { day: 4 as DayOfWeek, label: 'Qui' },
    { day: 5 as DayOfWeek, label: 'Sex' },
    { day: 6 as DayOfWeek, label: 'Sáb' }
  ];

  // Handlers for Mission Completion Reviews
  const handleReviewCompletion = async (
    completionId: string,
    decision: 'approved' | 'rejected'
  ) => {
    setLoading(true);
    setError(null);
    try {
      const note = reviewNote[completionId]?.trim() || undefined;
      const res = await api.reviewCompletion(completionId, decision, note);
      onRefresh(res.snapshot);
      setSuccess(decision === 'approved' ? 'Missão aprovada com sucesso!' : 'Missão recusada.');
      setReviewNote((prev) => {
        const next = { ...prev };
        delete next[completionId];
        return next;
      });
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao avaliar missão.');
    } finally {
      setLoading(false);
    }
  };

  // Handlers for Redemptions
  const handleUpdateRedemption = async (
    redemptionId: string,
    status: 'approved' | 'delivered' | 'rejected' | 'cancelled'
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateRedemptionStatus(redemptionId, status);
      onRefresh(res.snapshot);
      setSuccess(
        status === 'delivered'
          ? 'Recompensa marcada como entregue!'
          : status === 'cancelled'
          ? 'Resgate cancelado e estrelas estornadas com sucesso.'
          : 'Status do resgate atualizado!'
      );
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar resgate.');
    } finally {
      setLoading(false);
    }
  };

  // Handlers for Child Photos
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>, isEdit = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (isEdit) setEditPhotoProcessing(true);
    else setPhotoProcessing(true);
    setError(null);

    try {
      const compressedDataUrl = await processChildPhoto(file);
      if (isEdit) {
        setEditPhotoUrl(compressedDataUrl);
      } else {
        setChildPhotoUrl(compressedDataUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    } finally {
      if (isEdit) setEditPhotoProcessing(false);
      else setPhotoProcessing(false);
    }
  };

  const handleRemovePhoto = (childId?: string) => {
    setChildPhotoUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (childId) {
      api.updateChild(childId, { photoUrl: undefined }).then((res) => {
        onRefresh(res.snapshot);
      });
    }
  };

  const handleRemoveEditPhoto = () => {
    setEditPhotoUrl(null);
    if (editFileInputRef.current) editFileInputRef.current.value = '';
  };

  // Handlers for Child Profiles
  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createChild({
        name: childName.trim(),
        avatarId: childAvatar,
        themeColor: childColor,
        age: childAge ? parseInt(childAge, 10) : undefined,
        photoUrl: childPhotoUrl || undefined
      });
      onRefresh(res.snapshot);
      setShowAddChild(false);
      setChildName('');
      setChildAge('');
      setChildPhotoUrl(null);
      setSuccess('Perfil infantil adicionado com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar perfil.');
    } finally {
      setLoading(false);
    }
  };

  const openEditChildModal = (child: ChildProfile) => {
    setEditingChild(child);
    setEditName(child.name);
    setEditAge(child.age ? String(child.age) : '');
    setEditAvatar(child.avatarId);
    setEditColor(child.themeColor);
    setEditPhotoUrl(child.photoUrl || null);
  };

  const handleUpdateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChild) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateChild(editingChild.id, {
        name: editName.trim(),
        avatarId: editAvatar,
        themeColor: editColor,
        age: editAge ? parseInt(editAge, 10) : undefined,
        photoUrl: editPhotoUrl || undefined
      });
      onRefresh(res.snapshot);
      setEditingChild(null);
      setSuccess('Perfil atualizado com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar perfil.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleChildStatus = async (child: ChildProfile) => {
    setLoading(true);
    setError(null);
    try {
      const nextStatus = child.status === 'active' ? 'archived' : 'active';
      const res = await api.updateChild(child.id, { status: nextStatus });
      onRefresh(res.snapshot);
      setSuccess(nextStatus === 'active' ? 'Perfil reativado!' : 'Perfil arquivado.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar status da criança.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChild = async (child: ChildProfile) => {
    if (snapshot.children.length <= 1) {
      setError('A família deve ter pelo menos um perfil infantil ativo.');
      return;
    }
    if (!window.confirm(`Tem certeza que deseja excluir o perfil de ${child.name}? Esta ação não pode ser desfeita.`)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.deleteChild(child.id);
      onRefresh(res.snapshot);
      setSuccess('Perfil infantil excluído.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir perfil infantil.');
    } finally {
      setLoading(false);
    }
  };

  // Handlers for Missions
  const toggleDay = (day: DayOfWeek, currentDays: DayOfWeek[], setter: (d: DayOfWeek[]) => void) => {
    if (currentDays.includes(day)) {
      if (currentDays.length === 1) return; // Keep at least one day
      setter(currentDays.filter((d) => d !== day));
    } else {
      setter([...currentDays, day].sort());
    }
  };

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createMission({
        title: missionTitle.trim(),
        description: missionDescription.trim(),
        category: missionCategory,
        icon: 'sparkles',
        starsReward: missionStars,
        daysOfWeek: missionDays,
        requiresApproval: missionRequiresApproval,
        childId: missionChildId,
        scheduledTime: missionScheduledTime.trim() || undefined
      });
      onRefresh(res.snapshot);
      setShowAddMission(false);
      setMissionTitle('');
      setMissionDescription('');
      setMissionScheduledTime('');
      setSuccess('Nova missão adicionada com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar missão.');
    } finally {
      setLoading(false);
    }
  };

  const openEditMissionModal = (mission: Mission) => {
    setEditingMission(mission);
    setEditMissionTitle(mission.title);
    setEditMissionDescription(mission.description || '');
    setEditMissionCategory(mission.category);
    setEditMissionStars(mission.starsReward);
    setEditMissionDays([...mission.daysOfWeek]);
    setEditMissionRequiresApproval(mission.requiresApproval);
    setEditMissionChildId(mission.childId);
    setEditMissionScheduledTime(mission.scheduledTime || '');
  };

  const handleUpdateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMission) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateMission(editingMission.id, {
        title: editMissionTitle.trim(),
        description: editMissionDescription.trim(),
        category: editMissionCategory,
        starsReward: editMissionStars,
        daysOfWeek: editMissionDays,
        requiresApproval: editMissionRequiresApproval,
        childId: editMissionChildId,
        scheduledTime: editMissionScheduledTime.trim() || undefined
      });
      onRefresh(res.snapshot);
      setEditingMission(null);
      setSuccess('Missão atualizada com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar missão.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleMissionStatus = async (mission: Mission) => {
    setLoading(true);
    setError(null);
    try {
      const nextStatus = mission.status === 'active' ? 'paused' : 'active';
      const res = await api.updateMission(mission.id, { status: nextStatus });
      onRefresh(res.snapshot);
      setSuccess(nextStatus === 'active' ? 'Missão ativada!' : 'Missão pausada.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alterar status da missão.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMission = async (mission: Mission) => {
    if (!window.confirm(`Tem certeza que deseja excluir a missão "${mission.title}"?`)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.deleteMission(mission.id);
      onRefresh(res.snapshot);
      setSuccess('Missão excluída com sucesso.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir missão.');
    } finally {
      setLoading(false);
    }
  };

  // Handlers for Rewards
  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createReward({
        title: rewardTitle.trim(),
        description: rewardDescription.trim(),
        costStars: rewardCost,
        icon: 'gift',
        authorizedChildId: rewardChildId,
        redemptionLimit: rewardLimit === '' ? undefined : Number(rewardLimit)
      });
      onRefresh(res.snapshot);
      setShowAddReward(false);
      setRewardTitle('');
      setRewardDescription('');
      setRewardLimit('');
      setSuccess('Recompensa cadastrada!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar recompensa.');
    } finally {
      setLoading(false);
    }
  };

  const openEditRewardModal = (reward: Reward) => {
    setEditingReward(reward);
    setEditRewardTitle(reward.title);
    setEditRewardDescription(reward.description || '');
    setEditRewardCost(reward.costStars);
    setEditRewardChildId(reward.authorizedChildId || 'all');
    setEditRewardLimit(reward.redemptionLimit !== undefined ? reward.redemptionLimit : '');
  };

  const handleUpdateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReward) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateReward(editingReward.id, {
        title: editRewardTitle.trim(),
        description: editRewardDescription.trim(),
        costStars: editRewardCost,
        authorizedChildId: editRewardChildId,
        redemptionLimit: editRewardLimit === '' ? undefined : Number(editRewardLimit)
      });
      onRefresh(res.snapshot);
      setEditingReward(null);
      setSuccess('Recompensa atualizada!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar recompensa.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleRewardAvailability = async (reward: Reward) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateReward(reward.id, { available: !reward.available });
      onRefresh(res.snapshot);
      setSuccess(reward.available ? 'Recompensa pausada.' : 'Recompensa disponível na loja!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar disponibilidade.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteReward = async (reward: Reward) => {
    if (!window.confirm(`Tem certeza que deseja excluir a recompensa "${reward.title}"?`)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.deleteReward(reward.id);
      onRefresh(res.snapshot);
      setSuccess('Recompensa excluída.');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir recompensa.');
    } finally {
      setLoading(false);
    }
  };

  // Handlers for Star Adjustments
  const handleAdjustStars = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustChildId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.adjustStars({
        childId: adjustChildId,
        amount: Number(adjustAmount),
        description: adjustDescription.trim() || 'Ajuste manual pelo responsável'
      });
      onRefresh(res.snapshot);
      setShowAdjustStars(false);
      setAdjustDescription('');
      setSuccess('Ajuste de estrelas efetuado com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ajustar estrelas.');
    } finally {
      setLoading(false);
    }
  };

  // Handlers for Settings & LGPD
  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.updateSettings({
        familyName: newFamilyName.trim(),
        guardianName: newGuardianName.trim(),
        currentPin: currentPin || undefined,
        newPin: newPin || undefined,
        currentPassword: currentPassword || undefined,
        newPassword: newPassword || undefined
      });
      onRefresh(res.snapshot);
      setCurrentPin('');
      setNewPin('');
      setCurrentPassword('');
      setNewPassword('');
      setSuccess('Configurações salvas com sucesso!');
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
    } catch (err) {
      setError('Falha ao exportar arquivo.');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationWord.trim().toUpperCase() !== 'EXCLUIR') {
      setError('Digite "EXCLUIR" em maiúsculas para confirmar.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.deleteAccount();
      setShowDeleteAccountModal(false);
      if (onAccountDeleted) {
        onAccountDeleted();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao excluir conta.');
      setLoading(false);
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

  // Filter transactions for ledger
  const filteredTransactions = snapshot.transactions.filter((tx) => {
    if (ledgerChildFilter === 'all') return true;
    return tx.childId === ledgerChildFilter;
  });

  return (
    <div className="space-y-6 pb-20">
      {/* Top Banner */}
      <div className="rounded-3xl bg-slate-800 p-5 md:p-6 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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

          {/* Action buttons */}
          <div className="flex flex-row flex-wrap items-center gap-2.5 pt-2 lg:pt-0 w-full lg:w-auto">
            {snapshot.planConfig.tier === 'free' && (
              <button
                type="button"
                onClick={onOpenUpgrade}
                className="flex-1 sm:flex-initial min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 text-center"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{t('upgradePremium')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnToKidMode}
              className="flex-1 sm:flex-initial min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 font-bold text-xs transition flex items-center justify-center gap-2 text-center"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span>{t('returnToKidMode')}</span>
            </button>
          </div>
        </div>

        {/* Family KPI Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-700">
          <div className="p-3 rounded-2xl bg-slate-700/60 border border-slate-600/50">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total de Estrelas
            </span>
            <div className="text-lg md:text-xl font-black text-amber-300 flex items-center gap-1 mt-0.5">
              <Star className="h-4 w-4 fill-amber-300" />
              <span>{totalFamilyStars}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-700/60 border border-slate-600/50">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Perfis de Crianças
            </span>
            <div className="text-lg md:text-xl font-black text-sky-300 flex items-center gap-1 mt-0.5">
              <Users className="h-4 w-4" />
              <span>{snapshot.children.length} / {snapshot.planConfig.maxActiveChildren}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-700/60 border border-slate-600/50">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Pendentes de Análise
            </span>
            <div className="text-lg md:text-xl font-black text-orange-300 flex items-center gap-1 mt-0.5">
              <Clock className="h-4 w-4" />
              <span>{totalPending}</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-slate-700/60 border border-slate-600/50">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Concluídas Hoje
            </span>
            <div className="text-lg md:text-xl font-black text-emerald-300 flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="h-4 w-4" />
              <span>{completedTodayCount}</span>
            </div>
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

      {/* Responsive Navigation Tabs (Full visibility on tablet and mobile) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 p-1.5 rounded-2xl bg-slate-100 border border-slate-200 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('approvals')}
          className={`w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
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
          className={`w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'children'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="h-3.5 w-3.5 text-sky-500 shrink-0" />
          <span className="truncate">{t('tabChildren')} ({snapshot.children.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('missions')}
          className={`w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'missions'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <span className="truncate">{t('tabMissions')} ({snapshot.missions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rewards')}
          className={`w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'rewards'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Gift className="h-3.5 w-3.5 text-orange-500 shrink-0" />
          <span className="truncate">{t('tabRewards')} ({snapshot.rewards.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'ledger'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <span>{t('tabLedger')}</span>
        </button>

                <button type="button" onClick={() => setActiveTab('reports')} className={'w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ' + (activeTab === 'reports' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900')}>
          <History className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
          <span>{lang === 'pt-BR' ? 'Relatórios' : 'Reports'}</span>
        </button>
<button
          type="button"
          onClick={() => setActiveTab('plans')}
          className={`w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
            activeTab === 'plans'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CreditCard className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span className="truncate">Plano & Moedas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`col-span-2 sm:col-span-2 lg:col-span-1 w-full min-h-[44px] py-2 px-2.5 rounded-xl font-bold transition flex items-center justify-center gap-1.5 text-center ${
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

                      {/* Optional Note / Feedback for Child */}
                      <div className="mt-3">
                        <input
                          type="text"
                          placeholder="Mensagem de carinho ou orientação (opcional)..."
                          value={reviewNote[comp.id] || ''}
                          onChange={(e) =>
                            setReviewNote({ ...reviewNote, [comp.id]: e.target.value })
                          }
                          className="w-full text-xs px-3 py-2 rounded-xl border border-amber-200 bg-white/90 placeholder:text-slate-400 focus:border-amber-500 outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-amber-200/60 flex flex-wrap items-center gap-2">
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

          {/* Pending & Approved Reward Redemptions */}
          <div className="pt-6 border-t border-slate-200">
            <h3 className="text-lg font-bold text-slate-800 font-heading mb-1">
              {t('pendingRedemptionsTitle')}
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              {t('pendingRedemptionsSubtitle')}
            </p>

            {pendingRedemptions.length === 0 && approvedRedemptions.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
                {t('noPendingRedemptions')}
              </div>
            ) : (
              <div className="space-y-3">
                {/* 1. Solicitados */}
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
                          <span className="text-xs text-amber-700 bg-amber-100 font-bold px-2 py-0.5 rounded-full">
                            Solicitado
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
                          Aprovar Pedido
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

                {/* 2. Aprovados (Aguardando Entrega dos Pais) */}
                {approvedRedemptions.map((red) => {
                  const child = snapshot.children.find((c) => c.id === red.childId);

                  return (
                    <div
                      key={red.id}
                      className="p-5 rounded-3xl bg-emerald-50/40 border border-emerald-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                            {child ? child.name : 'Criança'}
                          </span>
                          <span className="text-xs text-sky-700 bg-sky-100 font-bold px-2 py-0.5 rounded-full">
                            Aprovado (Pendente Entrega)
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            {new Date(red.requestedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-800">
                          {red.rewardTitle}
                        </h4>
                        <p className="text-xs text-slate-500 font-medium">
                          Estrelas debitadas ({red.costStars} ★). Entregue a recompensa para a criança!
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'delivered')}
                          className="min-h-[44px] py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>{t('markDelivered')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'cancelled')}
                          className="min-h-[44px] py-2 px-3.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition"
                        >
                          Cancelar e Estornar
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

      {/* 2. CHILDREN PROFILES TAB */}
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

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
                    Idade (anos)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={17}
                    placeholder="Ex: 6"
                    value={childAge}
                    onChange={(e) => setChildAge(e.target.value)}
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
                    onChange={(e) => handlePhotoUpload(e, false)}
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
            {snapshot.children.map((child) => {
              const starsBalance = calculateChildStarBalance(snapshot.transactions, child.id, snapshot.family.id);

              return (
                <div
                  key={child.id}
                  className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {child.photoUrl ? (
                        <div className="relative">
                          <img
                            src={child.photoUrl}
                            alt={child.name}
                            className="h-14 w-14 rounded-2xl object-cover border-2 border-slate-200 shadow-sm"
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
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-3xl shadow-inner border border-amber-100">
                          {getAvatarEmoji(child.avatarId)}
                        </div>
                      )}

                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-slate-800">
                            {child.name}
                          </h4>
                          {child.age && (
                            <span className="text-[11px] font-semibold text-slate-500">
                              ({child.age} anos)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span
                            className={`text-xs font-bold ${
                              child.status === 'active' ? 'text-emerald-600' : 'text-slate-400'
                            }`}
                          >
                            {child.status === 'active' ? 'Perfil Ativo' : 'Arquivado'}
                          </span>
                          <span className="text-xs text-amber-600 font-bold font-mono-numbers">
                            ★ {starsBalance} estrelas
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditChildModal(child)}
                        title="Editar Perfil"
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition flex items-center justify-center"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleChildStatus(child)}
                        title={child.status === 'active' ? 'Arquivar' : 'Reativar'}
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition flex items-center justify-center"
                      >
                        {child.status === 'active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      {snapshot.children.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteChild(child)}
                          title="Excluir Criança"
                          className="min-h-[36px] min-w-[36px] p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition flex items-center justify-center"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                    <span>Tema: {child.themeColor}</span>
                    <span>Criado em {new Date(child.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* EDIT CHILD MODAL */}
          {editingChild && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
              <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-base font-bold text-slate-800 font-heading">
                    Editar Perfil de {editingChild.name}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditingChild(null)}
                    className="min-h-[36px] min-w-[36px] p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleUpdateChild} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Nome
                      </label>
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Idade (anos)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={17}
                        value={editAge}
                        onChange={(e) => setEditAge(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Avatar
                      </label>
                      <select
                        value={editAvatar}
                        onChange={(e) => setEditAvatar(e.target.value as AvatarId)}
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
                        Cor do Tema
                      </label>
                      <select
                        value={editColor}
                        onChange={(e) => setEditColor(e.target.value as ThemeColor)}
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

                  {/* Photo Edit */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Foto do Perfil
                    </label>
                    <div className="flex items-center gap-3">
                      {editPhotoUrl ? (
                        <div className="relative">
                          <img
                            src={editPhotoUrl}
                            alt="Preview"
                            className="h-14 w-14 rounded-2xl object-cover border-2 border-sky-400"
                          />
                          <button
                            type="button"
                            onClick={handleRemoveEditPhoto}
                            className="absolute -top-1.5 -right-1.5 rounded-full bg-rose-500 text-white p-0.5 hover:bg-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => editFileInputRef.current?.click()}
                          disabled={editPhotoProcessing}
                          className="min-h-[44px] py-2 px-3.5 rounded-xl border border-dashed border-slate-300 hover:border-sky-400 bg-slate-50 text-xs font-medium text-slate-600 flex items-center gap-2"
                        >
                          <Camera className="h-4 w-4 text-slate-400" />
                          <span>{editPhotoProcessing ? 'Processando...' : 'Carregar foto'}</span>
                        </button>
                      )}

                      <input
                        ref={editFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload(e, true)}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditingChild(null)}
                      className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading || editPhotoProcessing}
                      className="min-h-[44px] py-2 px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md"
                    >
                      Salvar Alterações
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTemplatesModal(true)}
                className="min-h-[44px] py-2.5 px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs transition flex items-center gap-1.5 shadow-2xs active:scale-95"
              >
                <Sparkles className="h-4 w-4 text-indigo-500" />
                <span>{lang === 'en-US' ? 'Ready-Made Packs' : 'Modelos Prontos'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddMission(!showAddMission)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>Nova Missão</span>
              </button>
            </div>
          </div>

          {showAddMission && (
            <form onSubmit={handleCreateMission} className="p-6 rounded-3xl bg-white border border-amber-200 shadow-md space-y-4 animate-in fade-in">
              <h4 className="text-base font-bold text-slate-800 font-heading">
                Criar Nova Missão
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Título da Missão
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Arrumar a cama"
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

              {/* Days of week selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Dias da Semana
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {daysOfWeekLabels.map(({ day, label }) => {
                    const isSelected = missionDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day, missionDays, setMissionDays)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          isSelected
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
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

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Horário Sugerido (opcional)
                  </label>
                  <input
                    type="time"
                    value={missionScheduledTime}
                    onChange={(e) => setMissionScheduledTime(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={missionRequiresApproval}
                    onChange={(e) => setMissionRequiresApproval(e.target.checked)}
                    className="h-4 w-4 rounded-sm text-amber-500 focus:ring-amber-400"
                  />
                  <span>Exigir Aprovação Parental antes de liberar estrelas</span>
                </label>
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

          {/* Missions List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {snapshot.missions.map((mission) => {
              const assignedChild = snapshot.children.find((c) => c.id === mission.childId);
              return (
                <div
                  key={mission.id}
                  className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                          {mission.category}
                        </span>
                        {assignedChild && (
                          <span className="text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md">
                            {assignedChild.name}
                          </span>
                        )}
                        {mission.scheduledTime && (
                          <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {mission.scheduledTime}
                          </span>
                        )}
                      </div>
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

                    {/* Days pills */}
                    <div className="flex items-center gap-1 mt-3 flex-wrap">
                      {daysOfWeekLabels.map(({ day, label }) => {
                        const active = mission.daysOfWeek.includes(day);
                        return (
                          <span
                            key={day}
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                              active
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-300'
                            }`}
                          >
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className={`font-bold ${mission.status === 'active' ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {mission.status === 'active' ? 'Ativa' : 'Pausada'}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditMissionModal(mission)}
                        title="Editar Missão"
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition flex items-center justify-center"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleMissionStatus(mission)}
                        title={mission.status === 'active' ? 'Pausar Missão' : 'Ativar Missão'}
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition flex items-center justify-center"
                      >
                        {mission.status === 'active' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMission(mission)}
                        title="Excluir Missão"
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition flex items-center justify-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* EDIT MISSION MODAL */}
          {editingMission && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
              <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-base font-bold text-slate-800 font-heading">
                    Editar Missão
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditingMission(null)}
                    className="min-h-[36px] min-w-[36px] p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleUpdateMission} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Título
                      </label>
                      <input
                        type="text"
                        required
                        value={editMissionTitle}
                        onChange={(e) => setEditMissionTitle(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Categoria
                      </label>
                      <select
                        value={editMissionCategory}
                        onChange={(e) => setEditMissionCategory(e.target.value as MissionCategory)}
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
                      Descrição
                    </label>
                    <textarea
                      rows={2}
                      value={editMissionDescription}
                      onChange={(e) => setEditMissionDescription(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Dias da Semana
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {daysOfWeekLabels.map(({ day, label }) => {
                        const isSelected = editMissionDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleDay(day, editMissionDays, setEditMissionDays)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                              isSelected
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Estrelas
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        required
                        value={editMissionStars}
                        onChange={(e) => setEditMissionStars(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Destinado a
                      </label>
                      <select
                        value={editMissionChildId}
                        onChange={(e) => setEditMissionChildId(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                      >
                        <option value="all">Todas as Crianças</option>
                        {snapshot.children.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Horário
                      </label>
                      <input
                        type="time"
                        value={editMissionScheduledTime}
                        onChange={(e) => setEditMissionScheduledTime(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center pt-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={editMissionRequiresApproval}
                        onChange={(e) => setEditMissionRequiresApproval(e.target.checked)}
                        className="h-4 w-4 rounded-sm text-amber-500 focus:ring-amber-400"
                      />
                      <span>Exigir Aprovação Parental</span>
                    </label>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditingMission(null)}
                      className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[44px] py-2 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md"
                    >
                      Salvar Alterações
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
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

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowTemplatesModal(true)}
                className="min-h-[44px] py-2.5 px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold text-xs transition flex items-center gap-1.5 shadow-2xs active:scale-95"
              >
                <Sparkles className="h-4 w-4 text-indigo-500" />
                <span>{lang === 'en-US' ? 'Ready-Made Ideas' : 'Modelos Prontos'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddReward(!showAddReward)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="h-4 w-4" />
                <span>Nova Recompensa</span>
              </button>
            </div>
          </div>

          {showAddReward && (
            <form onSubmit={handleCreateReward} className="p-6 rounded-3xl bg-white border border-orange-200 shadow-md space-y-4 animate-in fade-in">
              <h4 className="text-base font-bold text-slate-800 font-heading">
                Cadastrar Recompensa
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Nome da Recompensa
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Noite da Pizza em Família"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Destinado a
                  </label>
                  <select
                    value={rewardChildId}
                    onChange={(e) => setRewardChildId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden bg-white"
                  >
                    <option value="all">Todas as Crianças</option>
                    {snapshot.children.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Limite Máximo de Resgates (opcional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Sem limite"
                    value={rewardLimit}
                    onChange={(e) => setRewardLimit(e.target.value ? Number(e.target.value) : '')}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                  />
                </div>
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

          {/* Child star balances and reward affordability */}
          <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 md:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-slate-800 flex items-center gap-2"><Star className="h-4 w-4 fill-amber-400 text-amber-500" /> Pontua??o das crian?as</h4>
                <p className="text-xs text-slate-600 mt-1">Confira quantas estrelas cada crian?a tem e compare com o custo das premia??es.</p>
              </div>
              <select value={pointsChildFilter} onChange={(e) => setPointsChildFilter(e.target.value)} className="min-h-[40px] rounded-xl border border-amber-200 bg-white px-3 text-sm text-slate-700">
                <option value="all">Todas as crian?as</option>
                {snapshot.children.map((child) => <option key={child.id} value={child.id}>{child.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {snapshot.children.filter((child) => pointsChildFilter === 'all' || child.id === pointsChildFilter).map((child) => {
                const points = calculateChildStarBalance(snapshot.transactions, child.id, snapshot.family.id);
                const eligibleRewards = snapshot.rewards.filter((reward) => reward.available && (reward.authorizedChildId === 'all' || reward.authorizedChildId === child.id));
                const affordableCount = eligibleRewards.filter((reward) => points >= reward.costStars).length;
                const nextReward = eligibleRewards.filter((reward) => points < reward.costStars).sort((a, b) => a.costStars - b.costStars)[0];
                return (
                  <div key={child.id} className="rounded-xl border border-white bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 truncate">{child.name}</span>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-sm font-black text-amber-700">? {points}</span>
                    </div>
                    <p className="mt-2 text-xs text-slate-600">Pode resgatar {affordableCount} de {eligibleRewards.length} premia??es dispon?veis.</p>
                    {nextReward ? <p className="mt-1 text-xs text-slate-500">Pr?xima: {nextReward.title} ? faltam {Math.max(0, nextReward.costStars - points)} estrelas.</p> : eligibleRewards.length > 0 ? <p className="mt-1 text-xs font-semibold text-emerald-700">J? tem pontos para todas as premia??es dispon?veis!</p> : <p className="mt-1 text-xs text-slate-500">Cadastre premia??es para calcular o progresso.</p>}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Rewards List */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {snapshot.rewards.map((reward) => {
              const targetChild = snapshot.children.find((c) => c.id === reward.authorizedChildId);
              return (
                <div
                  key={reward.id}
                  className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xl">🎁</span>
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
                    {targetChild && (
                      <span className="inline-block text-[11px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md mt-2">
                        Exclusivo: {targetChild.name}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <div>
                      <span className="block text-[11px]">Resgates: {reward.redemptionsCount}</span>
                      <span className={reward.available ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                        {reward.available ? 'Disponível' : 'Pausado'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditRewardModal(reward)}
                        title="Editar Recompensa"
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition flex items-center justify-center"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleRewardAvailability(reward)}
                        title={reward.available ? 'Pausar Recompensa' : 'Disponibilizar'}
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition flex items-center justify-center"
                      >
                        {reward.available ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReward(reward)}
                        title="Excluir Recompensa"
                        className="min-h-[36px] min-w-[36px] p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition flex items-center justify-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* EDIT REWARD MODAL */}
          {editingReward && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
              <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h4 className="text-base font-bold text-slate-800 font-heading">
                    Editar Recompensa
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditingReward(null)}
                    className="min-h-[36px] min-w-[36px] p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <form onSubmit={handleUpdateReward} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Título
                      </label>
                      <input
                        type="text"
                        required
                        value={editRewardTitle}
                        onChange={(e) => setEditRewardTitle(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Custo (Estrelas)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={1000}
                        required
                        value={editRewardCost}
                        onChange={(e) => setEditRewardCost(Number(e.target.value))}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                      Detalhes
                    </label>
                    <textarea
                      rows={2}
                      value={editRewardDescription}
                      onChange={(e) => setEditRewardDescription(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Destinado a
                      </label>
                      <select
                        value={editRewardChildId}
                        onChange={(e) => setEditRewardChildId(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden bg-white"
                      >
                        <option value="all">Todas as Crianças</option>
                        {snapshot.children.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                        Limite de Resgates
                      </label>
                      <input
                        type="number"
                        min={1}
                        placeholder="Sem limite"
                        value={editRewardLimit}
                        onChange={(e) => setEditRewardLimit(e.target.value ? Number(e.target.value) : '')}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditingReward(null)}
                      className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[44px] py-2 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md"
                    >
                      Salvar Alterações
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. AUDIT LEDGER TAB */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-800 font-heading">
                Extrato Auditável de Estrelas
              </h3>
              <p className="text-xs text-slate-500">
                Registro histórico cronológico de cada estrela creditada, resgatada ou estornada.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Filter by Child */}
              <select
                value={ledgerChildFilter}
                onChange={(e) => setLedgerChildFilter(e.target.value)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white outline-hidden focus:border-amber-500"
              >
                <option value="all">Todas as Crianças</option>
                {snapshot.children.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowAdjustStars(!showAdjustStars)}
                className="min-h-[44px] py-2 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span>Bônus / Ajuste</span>
              </button>
            </div>
          </div>

          {/* Bonus / Adjustment Modal or Inline Form */}
          {showAdjustStars && (
            <form onSubmit={handleAdjustStars} className="p-5 rounded-3xl bg-amber-50/60 border border-amber-200 shadow-sm space-y-3 animate-in fade-in">
              <h4 className="text-sm font-bold text-slate-800 font-heading flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-500" />
                <span>Lançar Bônus ou Ajuste Manual de Estrelas</span>
              </h4>

              <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div><p className="text-xs font-semibold text-indigo-700">{lang === 'pt-BR' ? 'Comparação com a semana anterior' : 'Compared with previous week'}</p><p className="mt-1 text-sm text-indigo-900">{lang === 'pt-BR' ? 'Tarefas aprovadas na semana passada: ' : 'Approved tasks last week: '}{previousWeekApproved}</p></div>
            <span className={'inline-flex self-start sm:self-center rounded-full px-3 py-1 text-xs font-black ' + (weeklyChange > 0 ? 'bg-emerald-100 text-emerald-800' : weeklyChange < 0 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700')}>{weeklyChange > 0 ? '+' : ''}{weeklyChange} {lang === 'pt-BR' ? 'tarefas' : 'tasks'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Criança
                  </label>
                  <select
                    value={adjustChildId}
                    onChange={(e) => setAdjustChildId(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white outline-hidden"
                  >
                    {snapshot.children.map((c) => {
                      const curBalance = calculateChildStarBalance(snapshot.transactions, c.id, snapshot.family.id);
                      return (
                        <option key={c.id} value={c.id}>{c.name} (Saldo atual: {curBalance} ★)</option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Quantidade de Estrelas (+ ou -)
                  </label>
                  <input
                    type="number"
                    min={-500}
                    max={500}
                    required
                    value={adjustAmount}
                    onChange={(e) => setAdjustAmount(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Motivo / Descrição
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Bônus por ajudar nas compras"
                    value={adjustDescription}
                    onChange={(e) => setAdjustDescription(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-xs outline-hidden"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdjustStars(false)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs"
                >
                  Confirmar Lançamento
                </button>
              </div>
            </form>
          )}

          <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  Nenhuma transação registrada ainda para este filtro.
                </div>
              ) : (
                filteredTransactions.map((tx) => {
                  const child = snapshot.children.find((c) => c.id === tx.childId);
                  const isPositive = tx.amount > 0;

                  return (
                    <div
                      key={tx.id}
                      className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl font-bold font-mono text-sm shrink-0 ${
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
                            {child ? child.name : 'Criança'} • Tipo: <span className="font-semibold text-slate-600">{tx.type}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono text-slate-400 text-[11px] shrink-0">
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

      {/* WEEKLY FAMILY REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><div><h3 className="text-lg font-bold text-slate-800 font-heading">{lang === 'pt-BR' ? 'Relatório semanal da família' : 'Family weekly report'}</h3><p className="text-xs text-slate-500">{reportDays[0].date.toLocaleDateString(lang === 'pt-BR' ? 'pt-BR' : 'en-US')} - {reportDays[6].date.toLocaleDateString(lang === 'pt-BR' ? 'pt-BR' : 'en-US')}</p></div><div className="flex flex-col sm:flex-row gap-2"><button type="button" onClick={handlePrintWeeklyReport} className="min-h-[44px] px-4 py-2 rounded-xl border border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center gap-2">{lang === 'pt-BR' ? 'Imprimir / Salvar PDF' : 'Print / Save PDF'}</button><button type="button" onClick={handleExportWeeklyReport} className="min-h-[44px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2"><Download className="h-4 w-4" />{lang === 'pt-BR' ? 'Exportar relatório CSV' : 'Export CSV report'}</button></div></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3"><div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><p className="text-xs font-semibold text-emerald-700">{lang === 'pt-BR' ? 'Tarefas aprovadas' : 'Approved tasks'}</p><p className="mt-1 text-3xl font-black text-emerald-800">{reportApprovedTotal}</p></div><div className="rounded-2xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-semibold text-amber-700">{lang === 'pt-BR' ? 'Aguardando aprovação' : 'Awaiting approval'}</p><p className="mt-1 text-3xl font-black text-amber-800">{reportPendingTotal}</p></div><div className="rounded-2xl border border-sky-100 bg-sky-50 p-4"><p className="text-xs font-semibold text-sky-700">{lang === 'pt-BR' ? 'Estrelas conquistadas' : 'Stars earned'}</p><p className="mt-1 text-3xl font-black text-sky-800">{reportStarsTotal}</p></div></div>
          <section className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"><div><h4 className="font-bold text-slate-800">{lang === 'pt-BR' ? 'Atividade por dia' : 'Daily activity'}</h4><p className="text-xs text-slate-500">{lang === 'pt-BR' ? 'Conclusões aprovadas e pendentes na semana atual.' : 'Approved and pending completions for the current week.'}</p><div className="flex gap-3 mt-2 text-[10px] text-slate-500"><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-emerald-400" />{lang === 'pt-BR' ? 'Aprovadas' : 'Approved'}</span><span className="inline-flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-amber-400" />{lang === 'pt-BR' ? 'Pendentes' : 'Pending'}</span></div></div><div className="grid grid-cols-7 gap-2 items-end">{reportDays.map((day) => { const maxCount = Math.max(1, ...reportDays.map((item) => item.approved + item.pending)); const height = Math.max(6, ((day.approved + day.pending) / maxCount) * 100); return <div key={day.dateKey} className="min-w-0 flex flex-col items-center gap-2"><span className="text-[10px] font-bold text-slate-500">{day.approved + day.pending}</span><div className="w-full h-24 rounded-lg bg-slate-100 flex items-end overflow-hidden"><div className="w-full flex flex-col justify-end" style={{ height: height + '%' }}><div className="w-full bg-emerald-400" style={{ height: (day.approved / Math.max(1, day.approved + day.pending)) * 100 + '%' }} /><div className="w-full bg-amber-400" style={{ height: (day.pending / Math.max(1, day.approved + day.pending)) * 100 + '%' }} /></div></div><span className="text-[10px] text-slate-500 capitalize">{day.label}</span></div>; })}</div></section>
          <section className="rounded-3xl border border-slate-200 bg-white overflow-hidden"><div className="p-4 border-b border-slate-100"><h4 className="font-bold text-slate-800">{lang === 'pt-BR' ? 'Resumo por criança' : 'Summary by child'}</h4></div>{reportChildRows.length === 0 ? <p className="p-6 text-sm text-slate-500">{lang === 'pt-BR' ? 'Ainda não há perfis infantis para exibir.' : 'No child profiles to show yet.'}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="bg-slate-50 text-slate-500"><tr><th className="p-3 font-bold">{lang === 'pt-BR' ? 'Criança' : 'Child'}</th><th className="p-3 font-bold">{lang === 'pt-BR' ? 'Aprovadas' : 'Approved'}</th><th className="p-3 font-bold">{lang === 'pt-BR' ? 'Pendentes' : 'Pending'}</th><th className="p-3 font-bold">{lang === 'pt-BR' ? 'Recusadas' : 'Rejected'}</th><th className="p-3 font-bold">{lang === 'pt-BR' ? 'Estrelas' : 'Stars'}</th></tr></thead><tbody className="divide-y divide-slate-100">{reportChildRows.map((row) => <tr key={row.child.id}><td className="p-3 font-bold text-slate-800">{row.child.name}</td><td className="p-3 text-emerald-700 font-semibold">{row.approved}</td><td className="p-3 text-amber-700 font-semibold">{row.pending}</td><td className="p-3 text-rose-700 font-semibold">{row.rejected}</td><td className="p-3 text-sky-700 font-bold">{row.stars}</td></tr>)}</tbody></table></div>}</section>
        </div>
      )}
      {/* 6. PLANS & MULTI-CURRENCY TAB */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-base font-bold text-slate-800 font-heading">
                  Planos e Moedas Regionais
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Preços oficiais ajustados automaticamente para a sua região comercial.
                </p>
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
                    {formatCurrencyPrice(0, currency)}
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
                    {formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].monthly, currency)}
                    <span className="text-xs font-medium text-slate-500"> / mês</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 font-bold mt-0.5">
                    ou {formatCurrencyPrice(PLAN_CONFIGS.premium.prices[currency].yearly, currency)} / ano (33% OFF)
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

            {/* PIN Change */}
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

            {/* Password Change */}
            <div className="pt-2 border-t border-slate-100">
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Alterar Senha da Conta
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Senha Atual
                  </label>
                  <input
                    type="password"
                    placeholder="Senha atual"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Nova Senha (mínimo 8 caracteres)
                  </label>
                  <input
                    type="password"
                    placeholder="Nova senha"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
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
          </form>

          {/* Accessibility Settings */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3">
            <h4 className="text-base font-bold text-slate-800 font-heading flex items-center gap-2">
              <Sliders className="h-5 w-5 text-indigo-500" />
              Preferências de Acessibilidade
            </h4>
            <div className="flex items-center justify-between pt-1">
              <div>
                <p className="text-xs font-bold text-slate-700">Reduzir Movimento / Animações</p>
                <p className="text-[11px] text-slate-400">
                  Desativa animações de flutuação e confetes para evitar desconforto visual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReducedMotion(!reducedMotion)}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold transition ${
                  reducedMotion
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {reducedMotion ? 'Ativado' : 'Desativado'}
              </button>
            </div>
          </div>

          {/* LGPD Portability & Data Export */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
            <div>
              <h4 className="text-base font-bold text-slate-800 font-heading flex items-center gap-2">
                <Shield className="h-5 w-5 text-emerald-600" />
                Privacidade & Portabilidade de Dados (LGPD Art. 18)
              </h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Você tem direito à portabilidade de todos os dados registrados da sua família e de suas crianças, sem custos e em formato aberto (.JSON).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleExportData}
                className="min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 font-bold text-xs text-slate-700 flex items-center justify-center gap-2 transition"
              >
                <Download className="h-4 w-4" />
                <span>Exportar Dados da Família (JSON)</span>
              </button>
            </div>
          </div>

          {/* Danger Zone: Account Deletion */}
          <div className="p-6 rounded-3xl bg-rose-50/50 border border-rose-200 shadow-xs space-y-3">
            <div>
              <h4 className="text-base font-bold text-rose-800 font-heading flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-600" />
                Zona de Perigo: Exclusão de Conta
              </h4>
              <p className="text-xs text-rose-600/80 mt-1 leading-relaxed">
                A exclusão da conta é permanente e irreversível. Todos os dados da família, perfis das crianças, missões, fotos e transações serão apagados em definitivo (LGPD Art. 18, VI).
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowDeleteAccountModal(true)}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              <span>Excluir Conta Permanentemente</span>
            </button>
          </div>

          {/* Delete Account Confirmation Modal */}
          {showDeleteAccountModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
              <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4 animate-in zoom-in-95">
                <div className="flex items-center gap-3 text-rose-600">
                  <AlertTriangle className="h-7 w-7 shrink-0" />
                  <h4 className="text-base font-bold font-heading">
                    Confirmação de Exclusão Definitiva
                  </h4>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Para confirmar que você compreende que esta ação não pode ser desfeita e que todas as informações de sua família serão permanentemente removidas, digite a palavra <strong className="text-rose-600 font-mono">EXCLUIR</strong> abaixo:
                </p>

                <input
                  type="text"
                  placeholder="Digite EXCLUIR"
                  value={deleteConfirmationWord}
                  onChange={(e) => setDeleteConfirmationWord(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-rose-300 font-mono text-center tracking-widest text-sm focus:border-rose-500 outline-hidden"
                />

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDeleteAccountModal(false);
                      setDeleteConfirmationWord('');
                    }}
                    className="min-h-[44px] py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={loading || deleteConfirmationWord.trim().toUpperCase() !== 'EXCLUIR'}
                    onClick={handleDeleteAccount}
                    className="min-h-[44px] py-2 px-5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs shadow-md"
                  >
                    Excluir em Definitivo
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal de Modelos Prontos de Rotinas e Premiações */}
      <RoutineTemplatesModal
        isOpen={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        snapshot={snapshot}
        onRefresh={onRefresh}
        onOpenUpgradeModal={onOpenUpgrade}
      />
    </div>
  );
};
