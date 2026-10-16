import React, { useState } from 'react';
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
  ExternalLink
} from 'lucide-react';
import type {
  AvatarId,
  DayOfWeek,
  FamilySnapshot,
  MissionCategory,
  ThemeColor
} from '../domain/types.ts';
import { MISSION_CATEGORIES } from '../domain/types.ts';
import { api } from '../api.ts';

interface GuardianViewProps {
  snapshot: FamilySnapshot;
  onRefresh: (newSnapshot: FamilySnapshot) => void;
  onReturnToKidMode: () => void;
  onOpenUpgrade: () => void;
}

export const GuardianView: React.FC<GuardianViewProps> = ({
  snapshot,
  onRefresh,
  onReturnToKidMode,
  onOpenUpgrade
}) => {
  const [activeTab, setActiveTab] = useState<
    'approvals' | 'missions' | 'rewards' | 'children' | 'ledger' | 'settings'
  >('approvals');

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

  // New Reward Form state
  const [showAddReward, setShowAddReward] = useState(false);
  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDescription, setRewardDescription] = useState('');
  const [rewardCost, setRewardCost] = useState(30);

  // New Child Form state
  const [showAddChild, setShowAddChild] = useState(false);
  const [childName, setChildName] = useState('');
  const [childAvatar, setChildAvatar] = useState<AvatarId>('bear');
  const [childColor, setChildColor] = useState<ThemeColor>('sky');

  // Settings state
  const [newFamilyName, setNewFamilyName] = useState(snapshot.family.familyName);
  const [newGuardianName, setNewGuardianName] = useState(snapshot.family.guardianName);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');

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

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.createMission({
        title: missionTitle,
        description: missionDescription,
        category: missionCategory,
        icon: 'sparkles',
        starsReward: missionStars,
        daysOfWeek: missionDays,
        requiresApproval: missionRequiresApproval,
        childId: missionChildId
      });
      onRefresh(res.snapshot);
      setShowAddMission(false);
      setMissionTitle('');
      setMissionDescription('');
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
        icon: 'gift'
      });
      onRefresh(res.snapshot);
      setShowAddReward(false);
      setRewardTitle('');
      setRewardDescription('');
      setSuccess('Recompensa cadastrada!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar recompensa.');
    } finally {
      setLoading(false);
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
        themeColor: childColor
      });
      onRefresh(res.snapshot);
      setShowAddChild(false);
      setChildName('');
      setSuccess('Perfil infantil adicionado com sucesso!');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar perfil.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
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
    } catch (err) {
      setError('Falha ao exportar arquivo.');
    }
  };

  return (
    <div className="space-y-6 pb-20">
      {/* Top Banner to Return to Kid Mode */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-3xl bg-slate-800 p-5 text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-slate-900 shadow-md">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold font-heading">
                Área dos Pais & Responsáveis
              </h2>
              <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                {snapshot.planConfig.name}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Gerencie tarefas, valide conquistas e acompanhe a evolução positiva dos hábitos.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {snapshot.planConfig.tier === 'free' && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Sparkles className="h-4 w-4" />
              Upgrade Premium
            </button>
          )}

          <button
            type="button"
            onClick={onReturnToKidMode}
            className="flex-1 sm:flex-none py-2.5 px-4 rounded-xl bg-slate-700 hover:bg-slate-600 font-bold text-xs transition flex items-center justify-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar ao Modo Criança</span>
          </button>
        </div>
      </div>

      {/* Feedback alerts */}
      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-xs font-bold uppercase hover:underline">
            Fechar
          </button>
        </div>
      )}
      {success && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm font-medium text-emerald-700">
          {success}
        </div>
      )}

      {/* NAVIGATION TABS */}
      <div className="flex overflow-x-auto gap-2 p-1 rounded-2xl bg-slate-100 border border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('approvals')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
            activeTab === 'approvals'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <span>Aprovações</span>
          {totalPending > 0 && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-black text-white">
              {totalPending}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('missions')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
            activeTab === 'missions'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Award className="h-4 w-4 text-amber-500" />
          <span>Missões & Hábitos ({snapshot.missions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rewards')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
            activeTab === 'rewards'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Gift className="h-4 w-4 text-orange-500" />
          <span>Recompensas ({snapshot.rewards.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('children')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
            activeTab === 'children'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4 text-sky-500" />
          <span>Crianças ({snapshot.children.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
            activeTab === 'ledger'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="h-4 w-4 text-slate-500" />
          <span>Extrato de Estrelas</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
            activeTab === 'settings'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Settings className="h-4 w-4 text-slate-500" />
          <span>Configurações & LGPD</span>
        </button>
      </div>

      {/* 1. APPROVALS TAB */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-800 font-heading">
              Missões Concluídas Aguardando Sua Aprovação
            </h3>
            <p className="text-xs text-slate-500">
              Confira as tarefas realizadas pelas crianças para liberar as estrelas no saldo.
            </p>
          </div>

          {pendingCompletions.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
              Nenhuma missão aguardando aprovação no momento! Tudo em dia.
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

                    <div className="mt-5 pt-3 border-t border-amber-200/60 flex items-center gap-3">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleReviewCompletion(comp.id, 'approved')}
                        className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-xs transition flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Aprovar & Creditar Estrelas</span>
                      </button>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => handleReviewCompletion(comp.id, 'rejected')}
                        className="py-2 px-3 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition"
                      >
                        Recusar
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
              Solicitações de Resgate de Recompensas
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Quando aprovado ou entregue, o resgate é finalizado. Se rejeitado, as estrelas são automaticamente devolvidas à criança!
            </p>

            {pendingRedemptions.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
                Nenhum pedido de resgate pendente.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingRedemptions.map((red) => {
                  const child = snapshot.children.find((c) => c.id === red.childId);

                  return (
                    <div
                      key={red.id}
                      className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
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

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'approved')}
                          className="py-2 px-3.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-xs transition"
                        >
                          Aprovar
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'delivered')}
                          className="py-2 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs shadow-xs transition"
                        >
                          Marcar como Entregue
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => handleUpdateRedemption(red.id, 'rejected')}
                          className="py-2 px-3.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold text-xs transition"
                        >
                          Recusar (Estornar)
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

      {/* 2. MISSIONS TAB */}
      {activeTab === 'missions' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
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
              className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Nova Missão</span>
            </button>
          </div>

          {/* ADD MISSION FORM */}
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
                    placeholder="Ex: Guardar os sapatos"
                    value={missionTitle}
                    onChange={(e) => setMissionTitle(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Categoria
                  </label>
                  <select
                    value={missionCategory}
                    onChange={(e) => setMissionCategory(e.target.value as MissionCategory)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                  >
                    {MISSION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Descrição ou Instruções Divertidas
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
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Destinado a
                  </label>
                  <select
                    value={missionChildId}
                    onChange={(e) => setMissionChildId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden bg-white"
                  >
                    <option value="all">Todas as Crianças</option>
                    {snapshot.children.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center pt-5">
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

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMission(false)}
                  className="py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="py-2 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md"
                >
                  Salvar Missão
                </button>
              </div>
            </form>
          )}

          {/* Missions List */}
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

      {/* 3. REWARDS TAB */}
      {activeTab === 'rewards' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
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
              className="py-2.5 px-4 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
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
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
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
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-orange-500 outline-hidden"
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

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddReward(false)}
                  className="py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="py-2 px-5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-md"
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
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>Resgates realizados: {reward.redemptionsCount}</span>
                  <span className={reward.available ? 'text-emerald-600 font-bold' : 'text-slate-400'}>
                    {reward.available ? 'Disponível' : 'Pausado'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. CHILDREN PROFILES TAB */}
      {activeTab === 'children' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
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
              className="py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar Criança</span>
            </button>
          </div>

          {showAddChild && (
            <form onSubmit={handleCreateChild} className="p-6 rounded-3xl bg-white border border-sky-200 shadow-md space-y-4 animate-in fade-in">
              <h4 className="text-base font-bold text-slate-800 font-heading">
                Novo Perfil Infantil
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Nome ou Apelido
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Tim"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Avatar
                  </label>
                  <select
                    value={childAvatar}
                    onChange={(e) => setChildAvatar(e.target.value as AvatarId)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden bg-white"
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
                    Cor Tema
                  </label>
                  <select
                    value={childColor}
                    onChange={(e) => setChildColor(e.target.value as ThemeColor)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-sky-500 outline-hidden bg-white"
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

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddChild(false)}
                  className="py-2 px-4 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="py-2 px-5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs shadow-md"
                >
                  Salvar Perfil
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {snapshot.children.map((child) => (
              <div
                key={child.id}
                className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-3xl shadow-inner border border-amber-100">
                    {child.avatarId === 'fox' && '🦊'}
                    {child.avatarId === 'bear' && '🐻'}
                    {child.avatarId === 'lion' && '🦁'}
                    {child.avatarId === 'rabbit' && '🐰'}
                    {child.avatarId === 'panda' && '🐼'}
                    {child.avatarId === 'cat' && '🐱'}
                    {child.avatarId === 'dog' && '🐶'}
                    {child.avatarId === 'star' && '⭐'}
                    {child.avatarId === 'rocket' && '🚀'}
                    {child.avatarId === 'unicorn' && '🦄'}
                  </div>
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

      {/* 6. SETTINGS & LGPD TAB */}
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
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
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
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:border-amber-500 outline-hidden"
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
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono tracking-widest focus:border-amber-500 outline-hidden"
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
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono tracking-widest focus:border-amber-500 outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="py-2 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-md transition"
              >
                Salvar Configurações
              </button>
            </div>
          </form>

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
                className="py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 font-bold text-xs text-slate-700 flex items-center justify-center gap-2 transition"
              >
                <Download className="h-4 w-4" />
                <span>Exportar Dados da Família (JSON)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
