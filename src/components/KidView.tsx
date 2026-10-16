import React, { useState } from 'react';
import {
  Sparkles,
  Star,
  Check,
  Clock,
  Gift,
  Award,
  ChevronRight,
  Flame,
  PartyPopper
} from 'lucide-react';
import type {
  ChildProfile,
  FamilySnapshot,
  Mission,
  MissionCategory,
  Reward
} from '../domain/types.ts';
import { MISSION_CATEGORIES } from '../domain/types.ts';
import { calculateChildStarBalance, hasDuplicateCompletionForDate } from '../domain/rules.ts';
import { api } from '../api.ts';

interface KidViewProps {
  snapshot: FamilySnapshot;
  activeChild: ChildProfile;
  onRefresh: (newSnapshot: FamilySnapshot) => void;
  onRequestParentArea: () => void;
}

export const KidView: React.FC<KidViewProps> = ({
  snapshot,
  activeChild,
  onRefresh,
  onRequestParentArea
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [celebration, setCelebration] = useState<{ missionTitle: string; stars: number } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loadingMissionId, setLoadingMissionId] = useState<string | null>(null);
  const [redeemingRewardId, setRedeemingRewardId] = useState<string | null>(null);

  const starBalance = calculateChildStarBalance(
    snapshot.transactions,
    activeChild.id,
    snapshot.family.id
  );

  const today = new Date();
  const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;
  const currentDayOfWeek = today.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;

  // Filter missions applicable to this child and today
  const childMissions = snapshot.missions.filter((m) => {
    if (m.status !== 'active') return false;
    const matchesChild = m.childId === 'all' || m.childId === activeChild.id;
    const matchesDay = Array.isArray(m.daysOfWeek) && m.daysOfWeek.includes(currentDayOfWeek);
    return matchesChild && matchesDay;
  });

  const filteredMissions =
    selectedCategory === 'Todas'
      ? childMissions
      : childMissions.filter((m) => m.category === selectedCategory);

  // Completions for today
  const todayCompletions = snapshot.completions.filter(
    (c) => c.childId === activeChild.id && c.dateKey === dateKey
  );

  const completedCount = todayCompletions.filter((c) => c.status !== 'rejected').length;
  const totalCount = childMissions.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleComplete = async (mission: Mission) => {
    setLoadingMissionId(mission.id);
    setActionError(null);
    try {
      const res = await api.completeMission(mission.id, activeChild.id, dateKey);
      onRefresh(res.snapshot);
      setCelebration({
        missionTitle: mission.title,
        stars: mission.starsReward
      });
      setTimeout(() => setCelebration(null), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível concluir a missão.');
    } finally {
      setLoadingMissionId(null);
    }
  };

  const handleRedeem = async (reward: Reward) => {
    setRedeemingRewardId(reward.id);
    setActionError(null);
    try {
      const res = await api.redeemReward(reward.id, activeChild.id);
      onRefresh(res.snapshot);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível solicitar o resgate.');
    } finally {
      setRedeemingRewardId(null);
    }
  };

  // Avatar icon lookup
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
    <div className="space-y-8 pb-16">
      {/* Celebration Modal / Banner */}
      {celebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-in zoom-in-95 duration-200">
          <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-amber-400 to-orange-500 p-8 text-center text-white shadow-2xl">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-white/20 backdrop-blur-md shadow-inner animate-bounce">
              <PartyPopper className="h-10 w-10 text-yellow-100" />
            </div>
            <h3 className="text-2xl font-black font-heading">PARABÉNS!</h3>
            <p className="mt-1 text-sm font-medium text-amber-100">
              Você concluiu a missão:
            </p>
            <p className="mt-1 font-bold text-lg text-white">
              "{celebration.missionTitle}"
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-2.5 text-amber-600 font-black text-xl shadow-lg font-mono-numbers">
              <Star className="h-6 w-6 fill-amber-500 text-amber-500" />
              <span>+{celebration.stars} ESTRELAS!</span>
            </div>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => setCelebration(null)}
                className="w-full py-3 rounded-2xl bg-white/20 hover:bg-white/30 font-bold text-sm tracking-wide transition active:scale-95"
              >
                Continuar Conquistando!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Kid Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 p-6 md:p-8 text-white shadow-xl shadow-amber-200/50">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4 text-center md:text-left">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-white/25 backdrop-blur-sm text-4xl shadow-inner border-2 border-white/40">
              {getAvatarEmoji(activeChild.avatarId)}
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold backdrop-blur-md uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5" />
                Modo Criança
              </div>
              <h2 className="text-2xl md:text-3xl font-black mt-1 font-heading">
                Olá, {activeChild.name}! ✨
              </h2>
              <p className="text-sm text-amber-100 font-medium">
                Pronto para conquistar suas missões de hoje?
              </p>
            </div>
          </div>

          {/* Big Star Balance Counter */}
          <div className="flex items-center gap-4 bg-white/20 backdrop-blur-md px-6 py-4 rounded-3xl border border-white/30 shadow-lg">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-300 text-amber-900 shadow-md">
              <Star className="h-8 w-8 fill-amber-500 text-amber-500 animate-spin-slow" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-amber-100">
                Seu Tesouro
              </div>
              <div className="text-3xl font-black text-white font-mono-numbers tracking-tight">
                {starBalance} <span className="text-lg font-bold">estrelas</span>
              </div>
            </div>
          </div>
        </div>

        {/* Daily progress bar */}
        <div className="mt-6 pt-5 border-t border-white/20">
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className="flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-yellow-200" />
              Progresso do Dia: {completedCount} de {totalCount} missões concluídas
            </span>
            <span className="font-mono-numbers">{progressPercent}%</span>
          </div>
          <div className="h-3 w-full rounded-full bg-white/20 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-white transition-all duration-500 shadow-sm"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {actionError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-700 flex items-center justify-between">
          <span>{actionError}</span>
          <button
            onClick={() => setActionError(null)}
            className="text-xs font-bold uppercase hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* MISSIONS SECTION */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-800 font-heading flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              Missões de Hoje
            </h3>
            <p className="text-xs text-slate-500">
              Cumpra suas tarefas diárias para ganhar estrelas mágicas!
            </p>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            {['Todas', ...MISSION_CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredMissions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-500 text-2xl">
              🎉
            </div>
            <h4 className="text-base font-bold text-slate-700">
              Nenhuma missão nesta categoria para hoje!
            </h4>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Seus pais podem adicionar novas missões a qualquer momento na Área dos Pais.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMissions.map((mission) => {
              const isCompleted = hasDuplicateCompletionForDate(
                snapshot.completions,
                mission.id,
                activeChild.id,
                dateKey
              );
              const completionRecord = snapshot.completions.find(
                (c) =>
                  c.missionId === mission.id &&
                  c.childId === activeChild.id &&
                  c.dateKey === dateKey
              );
              const isPending = completionRecord?.status === 'pending_approval';

              return (
                <div
                  key={mission.id}
                  className={`relative flex flex-col justify-between rounded-3xl border p-5 transition-all duration-200 ${
                    isCompleted && !isPending
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : isPending
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-white border-slate-200 hover:border-amber-300 hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                        {mission.category}
                      </span>
                      {mission.scheduledTime && (
                        <span className="flex items-center gap-1 text-[11px] font-mono text-slate-400">
                          <Clock className="h-3 w-3" />
                          {mission.scheduledTime}
                        </span>
                      )}
                    </div>

                    <h4 className="text-base font-bold text-slate-800 font-heading">
                      {mission.title}
                    </h4>
                    {mission.description && (
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                        {mission.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-amber-500 font-black text-sm font-mono-numbers">
                      <Star className="h-4 w-4 fill-amber-500" />
                      <span>+{mission.starsReward}</span>
                    </div>

                    {isCompleted && !isPending ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs">
                        <Check className="h-3.5 w-3.5" />
                        Concluída!
                      </div>
                    ) : isPending ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white shadow-xs animate-pulse">
                        <Clock className="h-3.5 w-3.5" />
                        Aguardando Pais
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingMissionId === mission.id}
                        onClick={() => handleComplete(mission)}
                        className="py-2 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs shadow-md hover:from-amber-600 hover:to-orange-600 active:scale-95 transition flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{loadingMissionId === mission.id ? 'Marcando...' : 'Concluir!'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* REWARD SHOP SECTION */}
      <div className="pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-800 font-heading flex items-center gap-2">
              <Gift className="h-5 w-5 text-orange-500" />
              Loja Mágica de Recompensas
            </h3>
            <p className="text-xs text-slate-500">
              Troque suas estrelas conquistadas por prêmios combinados com a família!
            </p>
          </div>
        </div>

        {snapshot.rewards.filter((r) => r.available).length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
            Nenhuma recompensa ativa no momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {snapshot.rewards
              .filter((r) => r.available)
              .map((reward) => {
                const canAfford = starBalance >= reward.costStars;
                const isRedeeming = redeemingRewardId === reward.id;

                return (
                  <div
                    key={reward.id}
                    className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs hover:shadow-md transition"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 text-2xl shadow-inner">
                          🎁
                        </div>
                        <div className="inline-flex items-center gap-1 rounded-2xl bg-amber-50 px-3 py-1 font-mono-numbers font-black text-amber-600 text-sm border border-amber-100">
                          <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                          <span>{reward.costStars}</span>
                        </div>
                      </div>

                      <h4 className="text-base font-bold text-slate-800 font-heading">
                        {reward.title}
                      </h4>
                      {reward.description && (
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                          {reward.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={!canAfford || isRedeeming}
                        onClick={() => handleRedeem(reward)}
                        className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition active:scale-95 shadow-xs ${
                          canAfford
                            ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-600 hover:to-amber-600'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {isRedeeming
                            ? 'Solicitando...'
                            : canAfford
                            ? 'Resgatar Recompensa'
                            : `Faltam ${reward.costStars - starBalance} estrelas`}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* CHILD'S RECENT REDEMPTIONS STATUS */}
      {snapshot.redemptions.filter((r) => r.childId === activeChild.id).length > 0 && (
        <div className="rounded-3xl bg-white border border-slate-200 p-6">
          <h4 className="text-sm font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            Seus Resgates Recentes
          </h4>
          <div className="space-y-2">
            {snapshot.redemptions
              .filter((r) => r.childId === activeChild.id)
              .slice(0, 5)
              .map((red) => (
                <div
                  key={red.id}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-800">{red.rewardTitle}</span>
                    <span className="font-mono text-amber-600 font-black">
                      ★ {red.costStars}
                    </span>
                  </div>

                  <div>
                    {red.status === 'requested' && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-bold">
                        Aguardando Pais
                      </span>
                    )}
                    {red.status === 'approved' && (
                      <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 font-bold">
                        Aprovado! Em breve
                      </span>
                    )}
                    {red.status === 'delivered' && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                        Entregue! 🎉
                      </span>
                    )}
                    {red.status === 'rejected' && (
                      <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold">
                        Estrelas Devolvidas
                      </span>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
