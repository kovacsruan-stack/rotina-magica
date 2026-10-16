import React, { useEffect, useState } from 'react';
import { CheckCircle2, Gift, Sparkles, Star, Lock, Clock, Volume2 } from 'lucide-react';
import {
  ChildProfile,
  FamilySnapshot,
  Mission,
  Reward
} from '../domain/types';
import {
  calculateChildStarBalance,
  filterMissionsForChildAndDate,
  translateRedemptionStatus
} from '../domain/rules';
import { MascotAvatar } from './MascotAvatar';
import { MascotCompanion } from './MascotCompanion';
import { DynamicIcon } from './MissionIcon';

interface ChildExperienceProps {
  snapshot: FamilySnapshot;
  selectedChildId: string;
  onSelectChild: (childId: string) => void;
  todayKey: string;
  onCompleteMission: (missionId: string, childId: string) => Promise<void>;
  onRedeemReward: (rewardId: string, childId: string) => Promise<void>;
  onRequestParentExit: () => void;
}

export function ChildExperience({
  snapshot,
  selectedChildId,
  onSelectChild,
  todayKey,
  onCompleteMission,
  onRedeemReward,
  onRequestParentExit
}: ChildExperienceProps) {
  const [language, setLanguage] = useState<'pt-BR' | 'en'>(() => localStorage.getItem('rotina_magica_language') === 'en' ? 'en' : 'pt-BR');
  const isEnglish = language === 'en';
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const activeChildren = snapshot.children.filter((c) => c.status === 'active');
  const currentChild: ChildProfile | undefined =
    activeChildren.find((c) => c.id === selectedChildId) || activeChildren[0];

  const [activeSubTab, setActiveSubTab] = useState<'missions' | 'rewards'>('missions');
  const [celebrationMessage, setCelebrationMessage] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [speakingMissionId, setSpeakingMissionId] = useState<string | null>(null);

  const stopMissionSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMissionId(null);
  };

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  useEffect(() => {
    stopMissionSpeech();
    // Stop narration when changing child, language or the active section.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubTab, currentChild?.id, language]);

  const handleRequestParentExit = () => {
    stopMissionSpeech();
    onRequestParentExit();
  };

  const speakMission = (mission: Mission) => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setFeedbackError(isEnglish
        ? 'Audio reading is not supported by this browser. Try a recent version of Chrome, Edge or Safari.'
        : 'A leitura em voz alta não está disponível neste navegador. Tente uma versão recente do Chrome, Edge ou Safari.');
      return;
    }
    if (speakingMissionId === mission.id) {
      window.speechSynthesis.cancel();
      setSpeakingMissionId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const text = [mission.title, mission.description, isEnglish ? `Earn ${mission.starsReward} stars.` : `Vale ${mission.starsReward} estrelas.`]
      .filter(Boolean).join('. ');
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = isEnglish ? 'en-US' : 'pt-BR';
    utterance.rate = 0.86;
    utterance.pitch = 1.08;
    utterance.onstart = () => setSpeakingMissionId(mission.id);
    utterance.onend = () => setSpeakingMissionId(null);
    utterance.onerror = () => setSpeakingMissionId(null);
    window.speechSynthesis.speak(utterance);
    setFeedbackError(null);
  };

  if (!currentChild) {
    return (
      <div className="min-h-screen bg-amber-50/40 flex flex-col items-center justify-center p-4 sm:p-6 text-center">
        <div className="absolute top-4 right-4"><label htmlFor="child-language" className="sr-only">Language / Idioma</label><select id="child-language" aria-label="Language / Idioma" value={language} onChange={(e) => { const next = e.target.value === 'en' ? 'en' : 'pt-BR'; setLanguage(next); localStorage.setItem('rotina_magica_language', next); }} className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold"><option value="pt-BR">🇧🇷 PT</option><option value="en">🇺🇸 EN</option></select></div>
        <div className="max-w-md bg-white border border-slate-200 rounded-3xl p-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">{isEnglish ? "No active child profile" : "Nenhum perfil infantil ativo"}</h1>
          <p className="text-sm text-slate-600 mb-6">
            {isEnglish ? "Ask a parent or guardian to activate or create a child profile in the Family Dashboard." : "Peça para um responsável ativar ou cadastrar um perfil infantil no Painel da Família."}
          </p>
          <button
            type="button"
            onClick={handleRequestParentExit}
            className="px-5 py-3 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors"
          >
            {isEnglish ? "Back to Parent Dashboard" : "Voltar ao Painel dos Responsáveis"}
          </button>
        </div>
      </div>
    );
  }

  const starBalance = calculateChildStarBalance(
    snapshot.transactions,
    currentChild.id,
    snapshot.family.id
  );

  const todaysMissions: Mission[] = filterMissionsForChildAndDate(
    snapshot.missions,
    currentChild.id,
    todayKey
  );

  const childCompletionsToday = snapshot.completions.filter(
    (c) => c.childId === currentChild.id && c.dateKey === todayKey
  );

  const completedOrPendingCount = todaysMissions.filter((m) =>
    childCompletionsToday.some(
      (c) =>
        c.missionId === m.id &&
        (c.status === 'approved' || c.status === 'pending_approval')
    )
  ).length;

  const progressPercentage =
    todaysMissions.length > 0
      ? Math.round((completedOrPendingCount / todaysMissions.length) * 100)
      : 0;

  const availableRewards: Reward[] = snapshot.rewards.filter(
    (r) =>
      r.available &&
      (r.authorizedChildId === 'all' || r.authorizedChildId === currentChild.id)
  );

  const childRedemptions = snapshot.redemptions.filter(
    (r) => r.childId === currentChild.id
  );

  const handleComplete = async (mission: Mission) => {
    stopMissionSpeech();
    setFeedbackError(null);
    setSubmittingId(mission.id);
    try {
      await onCompleteMission(mission.id, currentChild.id);
      if (mission.requiresApproval) {
        setCelebrationMessage(
          `${isEnglish ? "Great" : "Boa"}, ${currentChild.name}! ${isEnglish ? `You checked off "${mission.title}". A parent will confirm your +${mission.starsReward} stars!` : `Você marcou "${mission.title}". Agora um responsável vai confirmar suas +${mission.starsReward} estrelas!`}`
        );
      } else {
        setCelebrationMessage(
          `${isEnglish ? "Congratulations" : "Parabéns"}, ${currentChild.name}! ${isEnglish ? `You earned +${mission.starsReward} stars for "${mission.title}"!` : `Você ganhou +${mission.starsReward} estrelas com "${mission.title}"!`}`
        );
      }
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : (isEnglish ? 'Could not complete this mission.' : 'Não foi possível concluir a missão.'));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleRedeem = async (reward: Reward) => {
    setFeedbackError(null);
    setSubmittingId(reward.id);
    try {
      await onRedeemReward(reward.id, currentChild.id);
      setCelebrationMessage(
        `${isEnglish ? "Request sent!" : "Pedido enviado!"} ${isEnglish ? `You exchanged ${reward.costStars} stars for "${reward.title}". Talk to your parent or guardian!` : `Você trocou ${reward.costStars} estrelas por "${reward.title}". Converse com seus responsáveis!`}`
      );
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : (isEnglish ? 'Could not request this reward.' : 'Não foi possível solicitar a recompensa.'));
    } finally {
      setSubmittingId(null);
    }
  };

  const encouragementMessage =
    todaysMissions.length === 0
      ? (isEnglish ? 'You have no missions planned for today. Enjoy your free time or ask a grown-up to add a fun mission!' : 'Hoje você não tem missões programadas. Aproveite seu tempo livre ou peça a um responsável uma nova tarefa divertida!')
      : progressPercentage === 100
      ? (isEnglish ? 'Wow! You completed all of today’s missions! Amazing!' : 'Uau! Você completou todas as missões do dia! Que orgulho!')
      : progressPercentage >= 50
      ? (isEnglish ? 'You’re more than halfway through today’s missions! Keep shining!' : 'Você já passou da metade das missões de hoje! Continue brilhando!')
      : (isEnglish ? 'Every little mission makes your day more fun!' : 'Cada pequena missão cumprida deixa o seu dia mais divertido!');

  return (
    <div className="min-h-screen bg-[#FFFDF9] text-slate-900 flex flex-col">
      {/* Top Bar Infantil limpa: 3 zonas sem acesso administrativo direto */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-amber-200/70 px-4 sm:px-6 py-3">
        <div className="w-full max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-8">
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap">
              Rotina Mágica
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-2 bg-amber-50/80 p-1 rounded-xl border border-amber-200/60" aria-label={isEnglish ? "Child Navigation" : "Navegação da Criança"}>
            <button
              type="button"
              onClick={() => setActiveSubTab('missions')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                activeSubTab === 'missions'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {isEnglish ? `My Missions (${todaysMissions.length})` : `Minhas Missões (${todaysMissions.length})`}
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('rewards')}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                activeSubTab === 'rewards'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {isEnglish ? `Reward Chest (${availableRewards.length})` : `Baú de Recompensas (${availableRewards.length})`}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="child-language-main" className="sr-only">Language / Idioma</label>
            <select id="child-language-main" aria-label="Language / Idioma" value={language} onChange={(e) => { const next = e.target.value === 'en' ? 'en' : 'pt-BR'; setLanguage(next); localStorage.setItem('rotina_magica_language', next); }} className="rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold"><option value="pt-BR">🇧🇷 PT</option><option value="en">🇺🇸 EN</option></select>
            <button
              type="button"
              onClick={handleRequestParentExit}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Lock className="w-3.5 h-3.5" />
              {isEnglish ? 'Parent Area' : 'Área dos Pais'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Seletor de Abas Mobile (visível em celulares, toque >= 44px) */}
        <div className="grid grid-cols-2 gap-2 lg:hidden bg-amber-50/90 p-1.5 rounded-2xl border border-amber-200/70">
          <button
            type="button"
            onClick={() => setActiveSubTab('missions')}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap min-h-[44px] ${
              activeSubTab === 'missions'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-700'
            }`}
          >
            {isEnglish ? `Missions (${todaysMissions.length})` : `Missões (${todaysMissions.length})`}
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('rewards')}
            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap min-h-[44px] ${
              activeSubTab === 'rewards'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-700'
            }`}
          >
            {isEnglish ? `Rewards (${availableRewards.length})` : `Recompensas (${availableRewards.length})`}
          </button>
        </div>

        {/* Seletor de perfil infantil se houver mais de 1 ativo */}
        {activeChildren.length > 1 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-2">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">{isEnglish ? "Who is playing:" : "Quem está jogando:"}</span>
            {activeChildren.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => onSelectChild(child.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl border text-sm font-semibold transition-all whitespace-nowrap shrink-0 min-h-[44px] ${
                  child.id === currentChild.id
                    ? 'bg-amber-100 border-amber-400 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                <MascotAvatar avatarId={child.avatarId} size="sm" photoDataUrl={child.photoDataUrl} />
                <span>{child.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Hero Infantil de Saudação, Saldo de Estrelas e Barra de Progresso */}
        <section className="bg-white border border-amber-200/80 rounded-3xl p-5 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 lg:gap-6">
            <div className="flex items-center gap-4 sm:gap-5">
              <MascotAvatar avatarId={currentChild.avatarId} size="xl" photoDataUrl={currentChild.photoDataUrl} />
              <div>
                <p className="text-xs font-semibold text-amber-700 mb-1">
                  {isEnglish ? 'Hello, star explorer!' : 'Olá, explorador(a) das estrelas!'}
                </p>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900 font-display">
                  {isEnglish ? `${currentChild.name}'s Magic Day` : `Dia Mágico de ${currentChild.name}`}
                </h1>
                <p className="text-sm text-slate-600 mt-1">{encouragementMessage}</p>
              </div>
            </div>

            {/* Contador de Estrelas Grande e Legível */}
            <div
              className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-4 flex items-center gap-4 shrink-0"
              data-testid="child-star-balance"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-400 flex items-center justify-center text-slate-950 shrink-0">
                <Star className="w-7 h-7 fill-current" />
              </div>
              <div>
                <span className="block text-xs font-semibold text-amber-900">{isEnglish ? "My Stars" : "Minhas Estrelas"}</span>
                <span className="text-3xl font-bold text-slate-900 tabular-nums">
                  {starBalance}
                </span>
              </div>
            </div>
          </div>

          {/* Barra de Progresso Diário */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs sm:text-sm font-semibold mb-2">
              <span className="text-slate-700">
                {isEnglish ? "Today's mission progress" : 'Progresso das missões de hoje'}
              </span>
              <span className="text-slate-900 tabular-nums">
                {isEnglish ? `${completedOrPendingCount} of ${todaysMissions.length} complete (${progressPercentage}%)` : `${completedOrPendingCount} de ${todaysMissions.length} concluídas (${progressPercentage}%)`}
              </span>
            </div>
            <div
              className="w-full h-4 bg-slate-100 rounded-full overflow-hidden"
              role="progressbar"
              aria-label={isEnglish ? "Today's mission progress" : "Progresso das missões de hoje"}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercentage}
            >
              <div
                className="h-full bg-emerald-500 transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${progressPercentage / 100})` }}
              />
            </div>
          </div>
        </section>

        {/* Lumi: mascote 2D com expressão contextual e leitura de incentivo. */}
        <section className="mascot-guide flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-orange-50 p-4 sm:p-5">
          <MascotCompanion
            mood={progressPercentage === 100 ? 'celebrate' : progressPercentage > 0 ? 'encourage' : 'happy'}
            className="mascot-float mx-auto sm:mx-0 h-28 w-24 sm:h-32 sm:w-28 shrink-0 overflow-visible"
          />
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-base font-extrabold text-slate-900">{isEnglish ? 'I’m Lumi, your routine buddy!' : 'Oi! Eu sou a Lumi, sua amiga das rotinas!'}</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{encouragementMessage}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{isEnglish ? 'Tap “Listen to task” on any card and I’ll read it for you.' : 'Toque em “Ouvir tarefa” em qualquer cartão e a Lumi vai ler para você.'}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
                setFeedbackError(isEnglish
                  ? 'Audio reading is not supported by this browser.'
                  : 'A leitura em voz alta não está disponível neste navegador.');
                return;
              }
              if (speakingMissionId === 'encouragement') {
                stopMissionSpeech();
                return;
              }
              window.speechSynthesis.cancel();
              const utterance = new SpeechSynthesisUtterance(encouragementMessage);
              utterance.lang = isEnglish ? 'en-US' : 'pt-BR';
              utterance.rate = 0.86;
              utterance.pitch = 1.08;
              utterance.onstart = () => setSpeakingMissionId('encouragement');
              utterance.onend = () => setSpeakingMissionId(null);
              utterance.onerror = () => setSpeakingMissionId(null);
              window.speechSynthesis.speak(utterance);
              setFeedbackError(null);
            }}
            aria-label={speakingMissionId === 'encouragement' ? (isEnglish ? 'Stop Lumi narration' : 'Parar fala da Lumi') : (isEnglish ? 'Listen to Lumi' : 'Ouvir a Lumi')}
            className="inline-flex min-h-11 w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
          >
            <Volume2 className="h-5 w-5" aria-hidden="true" />
            {speakingMissionId === 'encouragement' ? (isEnglish ? 'Stop audio' : 'Parar áudio') : (isEnglish ? 'Listen to Lumi' : 'Ouvir a Lumi')}
          </button>
        </section>

        {/* Feedback de celebração ou aviso */}
        {celebrationMessage && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3">
              <Sparkles className="w-6 h-6 text-emerald-600 shrink-0" />
              <p className="text-sm font-semibold text-emerald-950">{celebrationMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => setCelebrationMessage(null)}
              className="px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {isEnglish ? 'Got it!' : 'Entendi!'}
            </button>
          </div>
        )}

        {feedbackError && (
          <div
            role="alert"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-sm font-medium text-rose-900 flex items-center justify-between"
          >
            <span>{feedbackError}</span>
            <button
              type="button"
              onClick={() => setFeedbackError(null)}
              className="text-xs font-semibold underline ml-4 whitespace-nowrap"
            >
              {isEnglish ? 'Close' : 'Fechar'}
            </button>
          </div>
        )}

        {/* ABA 1: MISSÕES DO DIA */}
        {activeSubTab === 'missions' && (
          <section className="space-y-4" aria-label={isEnglish ? "Today’s Mission List" : "Lista de Missões do Dia"}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h2 className="text-xl font-bold text-slate-900 font-display">
                {isEnglish ? "Today’s Missions" : "Missões de Hoje"}
              </h2>
              <span className="text-xs text-slate-500">
                {isEnglish ? 'Tap “Complete mission” after you finish a task' : 'Toque em “Concluir missão” quando terminar a tarefa'}
              </span>
            </div>

            {todaysMissions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center">
                <p className="text-base font-semibold text-slate-800">
                  {isEnglish ? 'No missions scheduled for today!' : 'Nenhuma missão programada para hoje!'}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  {isEnglish ? 'Enjoy some playtime, or ask your parent to add a new mission.' : 'Aproveite para brincar ou peça aos seus responsáveis para criar novas missões.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {todaysMissions.map((mission) => {
                  const completion = childCompletionsToday.find(
                    (c) =>
                      c.missionId === mission.id &&
                      (c.status === 'approved' || c.status === 'pending_approval')
                  );
                  const isApproved = completion?.status === 'approved';
                  const isPending = completion?.status === 'pending_approval';

                  return (
                    <article
                      key={mission.id}
                      className={`rounded-3xl border p-4 sm:p-6 flex flex-col justify-between gap-5 transition-colors ${
                        isApproved
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : isPending
                          ? 'bg-amber-50/40 border-amber-200'
                          : 'bg-white border-slate-200 hover:border-amber-300'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                            isApproved
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          <DynamicIcon name={mission.icon} className="w-7 h-7" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                            <span>{mission.category}</span>
                            {mission.scheduledTime && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{mission.scheduledTime}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-amber-700 tabular-nums">
                              +{mission.starsReward} {isEnglish ? 'stars' : 'estrelas'}
                            </span>
                          </div>

                          <h3 className="text-lg font-bold text-slate-900">
                            {mission.title}
                          </h3>
                          {mission.description && (
                            <p className="text-sm text-slate-600 mt-1">
                              {mission.description}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => speakMission(mission)}
                            aria-label={speakingMissionId === mission.id
                              ? (isEnglish ? `Stop reading mission ${mission.title}` : `Parar leitura da missão ${mission.title}`)
                              : (isEnglish ? `Listen to mission ${mission.title}` : `Ouvir a tarefa ${mission.title}`)}
                            aria-pressed={speakingMissionId === mission.id}
                            className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                          >
                            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            {speakingMissionId === mission.id
                              ? (isEnglish ? 'Stop audio' : 'Parar áudio')
                              : (isEnglish ? 'Listen to task' : 'Ouvir tarefa')}
                          </button>
                        </div>
                      </div>

                      <div className="pt-2">
                        {isApproved ? (
                          <div className="w-full min-h-[48px] rounded-2xl bg-emerald-100/80 text-emerald-900 font-semibold text-sm flex items-center justify-center gap-2 px-4">
                            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                            <span>{isEnglish ? `Mission Completed! (+${mission.starsReward} stars)` : `Missão Cumprida! (+${mission.starsReward} estrelas)`}</span>
                          </div>
                        ) : isPending ? (
                          <div className="w-full min-h-[48px] rounded-2xl bg-amber-100/80 text-amber-950 font-semibold text-sm flex items-center justify-center gap-2 px-4">
                            <Clock className="w-5 h-5 text-amber-800 shrink-0" />
                            <span>{isEnglish ? `Waiting for parent approval (+${mission.starsReward} stars)` : `Aguardando confirmação dos pais (+${mission.starsReward} estrelas)`}</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={submittingId === mission.id}
                            onClick={() => handleComplete(mission)}
                            aria-label={isEnglish ? `Complete mission: ${mission.title}` : `Concluir missão: ${mission.title}`}
                            className="w-full min-h-[48px] rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 px-4 transition-all cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0" />
                            <span>
                              {submittingId === mission.id
                                ? (isEnglish ? 'Saving…' : 'Salvando…')
                                : (isEnglish ? 'Complete mission' : 'Concluir missão')}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ABA 2: BAÚ DE RECOMPENSAS */}
        {activeSubTab === 'rewards' && (
          <section className="space-y-6" aria-label={isEnglish ? "Reward catalog" : "Catálogo de Recompensas"}>
            <div>
              <h2 className="text-xl font-bold text-slate-900 font-display">
                {isEnglish ? "Reward Chest" : "Baú de Recompensas"}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                {isEnglish ? 'Trade your stars for special moments with your family!' : 'Troque suas estrelas conquistadas por momentos especiais em família!'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {availableRewards.map((reward) => {
                const canAfford = starBalance >= reward.costStars;
                const limitReached =
                  typeof reward.redemptionLimit === 'number' &&
                  reward.redemptionLimit > 0 &&
                  reward.redemptionsCount >= reward.redemptionLimit;

                return (
                  <article
                    key={reward.id}
                    className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center shrink-0">
                        <DynamicIcon name={reward.icon} className="w-7 h-7" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                          <span className="font-semibold text-amber-800 tabular-nums">
                            {isEnglish ? 'Cost' : 'Custo'}: {reward.costStars} {isEnglish ? 'stars' : 'estrelas'}
                          </span>
                          {reward.redemptionLimit && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {isEnglish ? 'Left' : 'Restam'} {Math.max(0, reward.redemptionLimit - reward.redemptionsCount)}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900">{reward.title}</h3>
                        {reward.description && (
                          <p className="text-sm text-slate-600 mt-1">{reward.description}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || limitReached || submittingId === reward.id}
                      onClick={() => handleRedeem(reward)}
                      className={`w-full min-h-[48px] rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 px-4 transition-all ${
                        canAfford && !limitReached
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Gift className="w-5 h-5 shrink-0" />
                      <span>
                        {limitReached
                          ? (isEnglish ? 'Redemption limit reached' : 'Limite de resgates atingido')
                          : canAfford
                          ? (isEnglish ? `Request Reward (${reward.costStars} stars)` : `Pedir Recompensa (${reward.costStars} estrelas)`)
                          : (isEnglish ? `${reward.costStars - starBalance} stars needed` : `Faltam ${reward.costStars - starBalance} estrelas`)}
                      </span>
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Histórico de Pedidos da Criança */}
            {childRedemptions.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  {isEnglish ? "My Reward Requests" : "Meus Pedidos de Recompensa"}
                </h3>
                <div className="divide-y divide-slate-100">
                  {childRedemptions.map((red) => (
                    <div key={red.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{red.rewardTitle}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {red.costStars} estrelas · Status: {translateRedemptionStatus(red.status)}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {translateRedemptionStatus(red.status)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
