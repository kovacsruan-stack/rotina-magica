import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Check,
  Crown,
  Lock,
  Clock,
  Star,
  ChevronRight,
  BookOpen,
  Gift
} from 'lucide-react';
import type {
  ChildProfile,
  FamilySnapshot,
  RoutineTemplatePack,
  RewardTemplateItem
} from '../domain/types.ts';
import { ROUTINE_TEMPLATE_PACKS, REWARD_TEMPLATES } from '../domain/templates.ts';
import { api } from '../api.ts';
import { useI18n } from '../i18n/index.ts';

interface RoutineTemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: FamilySnapshot;
  onRefresh: (snapshot: FamilySnapshot) => void;
  onOpenUpgradeModal: () => void;
}

export const RoutineTemplatesModal: React.FC<RoutineTemplatesModalProps> = ({
  isOpen,
  onClose,
  snapshot,
  onRefresh,
  onOpenUpgradeModal
}) => {
  const { lang } = useI18n();
  const [activeTab, setActiveTab] = useState<'routines' | 'rewards'>('routines');
  const [selectedChildId, setSelectedChildId] = useState<string>('all');
  const [isApplying, setIsApplying] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  if (!isOpen) return null;

  const isPremium = snapshot.family.planTier === 'premium';
  const activeChildren = snapshot.children.filter((c) => c.status === 'active');

  const handleApplyRoutine = async (pack: RoutineTemplatePack) => {
    if (pack.isPremiumOnly && !isPremium) {
      onOpenUpgradeModal();
      return;
    }

    setIsApplying(true);
    setFeedback(null);
    try {
      const res = await api.applyRoutineTemplatePack(pack.id, selectedChildId);
      onRefresh(res.snapshot);
      setFeedback({
        text:
          lang === 'en-US'
            ? `Pack "${pack.titleEn}" applied successfully with ${pack.missions.length} new missions!`
            : `Pacote "${pack.title}" adicionado com sucesso (${pack.missions.length} novas missões)!`,
        type: 'success'
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Erro ao aplicar pacote de rotinas.',
        type: 'error'
      });
    } finally {
      setIsApplying(false);
    }
  };

  const handleApplyReward = async (tpl: RewardTemplateItem) => {
    if (tpl.isPremiumOnly && !isPremium) {
      onOpenUpgradeModal();
      return;
    }

    setIsApplying(true);
    setFeedback(null);
    try {
      const res = await api.applyRewardTemplate(tpl.id, selectedChildId, tpl.suggestedCostStars);
      onRefresh(res.snapshot);
      setFeedback({
        text:
          lang === 'en-US'
            ? `Reward "${tpl.titleEn}" added to your rewards catalog!`
            : `Recompensa "${tpl.title}" adicionada com sucesso ao catálogo!`,
        type: 'success'
      });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Erro ao adicionar recompensa.',
        type: 'error'
      });
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl rounded-[2rem] bg-white shadow-2xl border border-slate-200 overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 p-4 sm:p-6 text-white shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/30 backdrop-blur-xs border border-indigo-400/30">
                <Sparkles className="h-6 w-6 text-indigo-300" />
              </div>
              <div>
                <h3 id="templates-modal-title" className="text-xl sm:text-2xl font-black font-heading tracking-tight flex items-center gap-2">
                  <span>
                    {lang === 'en-US'
                      ? 'Ready-Made Routine & Reward Packs'
                      : 'Modelos Prontos de Rotinas & Premiações'}
                  </span>
                  {isPremium && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-300 border border-amber-400/40">
                      <Crown className="h-3 w-3" />
                      Premium
                    </span>
                  )}
                </h3>
                <p className="text-xs sm:text-sm text-indigo-200">
                  {lang === 'en-US'
                    ? '1-Click scientifically proven habits and healthy reward ideas curated for children.'
                    : 'Kits prontos em 1 clique criados por especialistas para desenvolver hábitos e harmonia familiar.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              title={lang === 'en-US' ? 'Close' : 'Fechar'}
              aria-label={lang === 'en-US' ? 'Close' : 'Fechar'}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Subheader Controls: Child selector & Tabs */}
          <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            {/* Child filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-indigo-200">
                {lang === 'en-US' ? 'Assign To:' : 'Destinar Para:'}
              </span>
              <select
                value={selectedChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="bg-indigo-950/70 border border-indigo-500/40 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-hidden focus:ring-2 focus:ring-indigo-400"
              >
                <option value="all">
                  {lang === 'en-US' ? '🌟 All Children (Shared)' : '🌟 Todas as Crianças (Compartilhado)'}
                </option>
                {activeChildren.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 rounded-2xl bg-black/30 p-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('routines');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                  activeTab === 'routines'
                    ? 'bg-white text-indigo-950 shadow-md'
                    : 'text-indigo-200 hover:bg-white/10'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span>{lang === 'en-US' ? 'Routine Packs' : 'Kits de Rotinas'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('rewards');
                  setFeedback(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition ${
                  activeTab === 'rewards'
                    ? 'bg-white text-indigo-950 shadow-md'
                    : 'text-indigo-200 hover:bg-white/10'
                }`}
              >
                <Gift className="h-4 w-4" />
                <span>{lang === 'en-US' ? 'Reward Ideas' : 'Ideias de Premiações'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Feedback Message */}
        {feedback && (
          <div
            role="alert"
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shrink-0 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-b border-rose-200'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {activeTab === 'routines' ? (
            /* ROUTINES TAB */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {lang === 'en-US'
                    ? 'Select a pack to instantly create all included missions with pre-configured icons, times, and stars.'
                    : 'Selecione um pacote para adicionar todas as missões prontas com horários, categorias e recompensas calibradas.'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {ROUTINE_TEMPLATE_PACKS.map((pack) => {
                  const isLocked = pack.isPremiumOnly && !isPremium;

                  return (
                    <div
                      key={pack.id}
                      className={`relative rounded-2xl p-5 border transition flex flex-col justify-between ${
                        isLocked
                          ? 'bg-gradient-to-br from-amber-50/40 via-white to-slate-50 border-amber-200'
                          : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md'
                      }`}
                    >
                      <div>
                        {/* Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="text-3xl p-1.5 rounded-2xl bg-slate-100 inline-block shadow-xs">
                              {pack.icon}
                            </span>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-heading text-base font-black text-slate-900">
                                  {lang === 'en-US' ? pack.titleEn : pack.title}
                                </h4>
                              </div>
                              <span className="text-[11px] font-bold text-slate-500">
                                🎯 {pack.targetAgeRange} • {pack.category}
                              </span>
                            </div>
                          </div>

                          {pack.isPremiumOnly ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900">
                              <Crown className="h-3 w-3 text-amber-600" />
                              Premium
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-800">
                              Essencial
                            </span>
                          )}
                        </div>

                        <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                          {lang === 'en-US' ? pack.descriptionEn : pack.description}
                        </p>

                        {/* Included Missions Preview */}
                        <div className="mt-3.5 space-y-1.5 rounded-xl bg-slate-50 p-2.5 border border-slate-100">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1">
                            {lang === 'en-US'
                              ? `Includes ${pack.missions.length} Missions:`
                              : `Inclui ${pack.missions.length} Missões:`}
                          </span>
                          {pack.missions.map((m, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs text-slate-700">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="shrink-0">{m.icon}</span>
                                <span className="font-medium truncate">
                                  {lang === 'en-US' && m.titleEn ? m.titleEn : m.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 font-mono-numbers text-amber-600 font-bold shrink-0 text-[11px]">
                                {m.scheduledTime && (
                                  <span className="text-slate-400 font-normal mr-1">
                                    <Clock className="h-3 w-3 inline mr-0.5" />
                                    {m.scheduledTime}
                                  </span>
                                )}
                                <span>+{m.starsReward}★</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Action Button */}
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end">
                        {isLocked ? (
                          <button
                            type="button"
                            onClick={onOpenUpgradeModal}
                            className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold text-amber-900 bg-gradient-to-r from-amber-300 to-amber-400 hover:from-amber-400 hover:to-amber-500 transition flex items-center justify-center gap-1.5 shadow-xs active:scale-95"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            <span>
                              {lang === 'en-US' ? 'Unlock with Premium' : 'Disponível no Plano Premium'}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isApplying}
                            onClick={() => handleApplyRoutine(pack)}
                            className="w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition flex items-center justify-center gap-1.5 shadow-xs active:scale-95"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {lang === 'en-US'
                                ? `Add Complete Routine (+${pack.missions.length})`
                                : `Adicionar Rotina Completa (+${pack.missions.length})`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* REWARDS TAB */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {lang === 'en-US'
                    ? 'Inspirational, healthy rewards proven to motivate positive routines without relying on material gifts.'
                    : 'Modelos de premiações afetivas e privilégios saudáveis para motivar o cumprimento das missões.'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                {REWARD_TEMPLATES.map((tpl) => {
                  const isLocked = tpl.isPremiumOnly && !isPremium;

                  return (
                    <div
                      key={tpl.id}
                      className={`relative rounded-2xl p-4 border transition flex flex-col justify-between ${
                        isLocked
                          ? 'bg-amber-50/40 border-amber-200'
                          : 'bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-3xl p-1 rounded-xl bg-slate-100 inline-block shadow-xs">
                            {tpl.icon}
                          </span>
                          {tpl.isPremiumOnly && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900">
                              <Crown className="h-3 w-3 text-amber-600" />
                              Premium
                            </span>
                          )}
                        </div>

                        <h4 className="mt-2.5 font-heading text-sm font-black text-slate-900">
                          {lang === 'en-US' ? tpl.titleEn : tpl.title}
                        </h4>
                        <p className="mt-1 text-xs text-slate-500 line-clamp-3 leading-relaxed">
                          {lang === 'en-US' ? tpl.descriptionEn : tpl.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-amber-600 font-mono-numbers font-black text-sm">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                          <span>{tpl.suggestedCostStars}★</span>
                        </div>

                        {isLocked ? (
                          <button
                            type="button"
                            onClick={onOpenUpgradeModal}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-300 hover:bg-amber-400 transition flex items-center gap-1"
                          >
                            <Lock className="h-3 w-3" />
                            <span>{lang === 'en-US' ? 'Premium' : 'Premium'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isApplying}
                            onClick={() => handleApplyReward(tpl)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition flex items-center gap-1 active:scale-95 shadow-xs"
                          >
                            <span>{lang === 'en-US' ? '+ Add' : '+ Adicionar'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {lang === 'en-US' ? 'Family Plan:' : 'Plano da Família:'}
            </span>
            <span className="capitalize font-bold text-indigo-700">
              {snapshot.family.planTier === 'premium' ? 'Família Premium ✨' : 'Plano Gratuito'}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition active:scale-95 shadow-sm"
          >
            {lang === 'en-US' ? 'Close' : 'Fechar'}
          </button>
        </div>
      </div>
    </div>
  );
};
