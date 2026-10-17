import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Star,
  Check,
  Clock,
  Gift,
  Award,
  Flame,
  Volume2,
  VolumeX,
  MessageCircleHeart
} from 'lucide-react';
import type {
  ChildProfile,
  FamilySnapshot,
  Mission,
  Reward,
  ThemeColor
} from '../domain/types.ts';
import { calculateChildStarBalance, hasDuplicateCompletionForDate } from '../domain/rules.ts';
import { getLocalizedMission, getLocalizedReward, getLocalizedCategory } from '../domain/localization.ts';
import { api } from '../api.ts';
import { LumiMascot, LumiExpression } from './LumiMascot.tsx';
import { speechManager } from '../utils/speech.ts';
import { useI18n } from '../i18n/index.ts';

interface KidViewProps {
  snapshot: FamilySnapshot;
  activeChild: ChildProfile;
  onRefresh: (newSnapshot: FamilySnapshot) => void;
  onRequestParentArea: () => void;
}

const THEME_GRADIENTS: Record<ThemeColor, string> = {
  amber: 'from-amber-400 via-orange-400 to-amber-500 shadow-amber-200/50',
  orange: 'from-orange-400 via-amber-500 to-orange-500 shadow-orange-200/50',
  emerald: 'from-emerald-400 via-teal-500 to-emerald-600 shadow-emerald-200/50',
  sky: 'from-sky-400 via-blue-500 to-indigo-500 shadow-sky-200/50',
  rose: 'from-rose-400 via-pink-500 to-rose-500 shadow-rose-200/50',
  violet: 'from-violet-400 via-purple-500 to-indigo-500 shadow-violet-200/50',
  indigo: 'from-indigo-400 via-blue-500 to-violet-600 shadow-indigo-200/50'
};

export const KidView: React.FC<KidViewProps> = ({
  snapshot,
  activeChild,
  onRefresh
}) => {
  const { lang, t } = useI18n();

  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [celebration, setCelebration] = useState<{ missionTitle: string; stars: number } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [loadingMissionId, setLoadingMissionId] = useState<string | null>(null);
  const [redeemingRewardId, setRedeemingRewardId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);
  const [lumiCustomBubble, setLumiCustomBubble] = useState<string | null>(null);
  const [lumiTipIndex, setLumiTipIndex] = useState<number>(0);

  // Stop any active speech on unmount or child switch
  useEffect(() => {
    speechManager.stop();
    setPlayingAudioId(null);
    setLumiCustomBubble(null);
    return () => {
      speechManager.stop();
    };
  }, [activeChild.id]);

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

  const categoryOptions = [
    { key: 'Todas', label: t('catAll') },
    { key: 'Higiene', label: t('catHigiene') },
    { key: 'Estudos', label: t('catEstudos') },
    { key: 'Organização', label: t('catOrganizacao') },
    { key: 'Saúde', label: t('catSaude') },
    { key: 'Autonomia', label: t('catAutonomia') },
    { key: 'Personalizadas', label: t('catPersonalizadas') }
  ];

  const filteredMissions =
    selectedCategory === 'Todas'
      ? childMissions
      : childMissions.filter((m) => m.category === selectedCategory);

  // Completions for today
  const todayCompletions = snapshot.completions.filter(
    (c) => c.childId === activeChild.id && c.dateKey === dateKey
  );

  const completedCount = childMissions.filter((m) =>
    hasDuplicateCompletionForDate(snapshot.completions, m.id, activeChild.id, dateKey)
  ).length;
  const totalCount = childMissions.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const isAllDone = totalCount > 0 && completedCount >= totalCount;

  // Primeira missão pendente do dia para a Lumi anunciar
  const nextPendingMission = childMissions.find((m) => {
    return !hasDuplicateCompletionForDate(
      snapshot.completions,
      m.id,
      activeChild.id,
      dateKey
    );
  });

  // Determine Lumi mascot expression and dialogue
  let lumiExpression: LumiExpression = 'happy';
  let defaultDialogue = `${t('hello')}, ${activeChild.name}! ${t('readyForMissions')}`;

  if (playingAudioId) {
    lumiExpression = 'guiding';
  } else if (totalCount === 0) {
    lumiExpression = 'idle';
    defaultDialogue = t('noMissionsScheduledToday');
  } else if (isAllDone) {
    lumiExpression = 'all-done';
    defaultDialogue = t('allMissionsDoneCheer');
  } else if (nextPendingMission) {
    lumiExpression = completedCount > 0 ? 'encouraging' : 'happy';
    const localizedNext = getLocalizedMission(nextPendingMission, lang);
    defaultDialogue =
      lang === 'en-US'
        ? `Next up: "${localizedNext.title}" (+${nextPendingMission.starsReward} ★)`
        : `Próxima missão: "${localizedNext.title}" (+${nextPendingMission.starsReward} ★)`;
  }

  const activeDialogue = lumiCustomBubble || defaultDialogue;

  const isPlayingNextTask = nextPendingMission
    ? playingAudioId === `lumi-next-${nextPendingMission.id}`
    : playingAudioId === 'lumi-cheer';

  const handleTapLumi = () => {
    const tipsPt = [
      `Você já tem ${starBalance} estrelas no seu tesouro, ${activeChild.name}! Continue brilhando! ✨`,
      isAllDone
        ? 'Uau! Todas as missões de hoje estão feitas! Hora de brincar e comemorar! 🎉'
        : `Cada missão cumprida com carinho deixa seu dia mais mágico! 🦊`,
      'Dica da Lumi: Você pode tocar em "Ouvir tarefa" em qualquer cartão para eu ler para você! 🔊'
    ];
    const tipsEn = [
      `You already have ${starBalance} stars in your treasure, ${activeChild.name}! Keep shining! ✨`,
      isAllDone
        ? 'Wow! Every mission for today is complete! Time to play and celebrate! 🎉'
        : `Every mission you complete makes your day more magical! 🦊`,
      'Lumi Tip: Tap "Listen to task" on any mission card and I will read it aloud for you! 🔊'
    ];
    const pool = lang === 'en-US' ? tipsEn : tipsPt;
    const nextTip = pool[lumiTipIndex % pool.length];
    setLumiTipIndex((prev) => prev + 1);
    setLumiCustomBubble(nextTip);
  };

  const handleComplete = async (mission: Mission) => {
    speechManager.stop();
    setPlayingAudioId(null);
    setLoadingMissionId(mission.id);
    setActionError(null);
    const idempotencyKey = `comp:${activeChild.id}:${mission.id}:${dateKey}:${todayCompletions.length}`;
    try {
      const res = await api.completeMission(mission.id, activeChild.id, dateKey, idempotencyKey);
      onRefresh(res.snapshot);
      const loc = getLocalizedMission(mission, lang);
      setCelebration({
        missionTitle: loc.title,
        stars: mission.starsReward
      });
      setLumiCustomBubble(
        lang === 'en-US'
          ? `Yay! You finished "${loc.title}"! So proud of you!`
          : `Oba! Você concluiu "${loc.title}"! Estou muito orgulhosa de você!`
      );
      setTimeout(() => setCelebration(null), 4000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível concluir a missão.');
    } finally {
      setLoadingMissionId(null);
    }
  };

  const handlePlayAudio = (mission: Mission) => {
    if (playingAudioId === mission.id) {
      speechManager.stop();
      setPlayingAudioId(null);
      return;
    }

    const localized = getLocalizedMission(mission, lang);
    setLumiCustomBubble(
      lang === 'en-US'
        ? `Reading mission: "${localized.title}" — ${localized.description}`
        : `Lendo missão: "${localized.title}" — ${localized.description}`
    );

    const started = speechManager.speakMission(
      mission,
      lang,
      () => setPlayingAudioId(mission.id),
      () => setPlayingAudioId(null),
      () => {
        setPlayingAudioId(null);
      }
    );

    if (started) {
      setPlayingAudioId(mission.id);
    }
  };

  const handlePlayNextMission = () => {
    if (!nextPendingMission) {
      if (isAllDone) {
        const msg =
          lang === 'en-US'
            ? `Congratulations ${activeChild.name}! You finished all your missions today! You are a superstar!`
            : `Parabéns ${activeChild.name}! Você completou todas as missões de hoje! Você é um campeão das estrelas!`;
        setLumiCustomBubble(msg);
        speechManager.speakCheer(
          activeChild.name,
          msg,
          lang,
          () => setPlayingAudioId('lumi-cheer'),
          () => setPlayingAudioId(null)
        );
      }
      return;
    }

    const actionId = `lumi-next-${nextPendingMission.id}`;
    if (playingAudioId === actionId) {
      speechManager.stop();
      setPlayingAudioId(null);
      return;
    }

    const loc = getLocalizedMission(nextPendingMission, lang);
    setLumiCustomBubble(
      lang === 'en-US'
        ? `Next mission: "${loc.title}" (+${nextPendingMission.starsReward} stars)!`
        : `Próxima missão: "${loc.title}" (+${nextPendingMission.starsReward} estrelas)!`
    );

    speechManager.speakNextMission(
      nextPendingMission,
      activeChild.name,
      lang,
      () => setPlayingAudioId(actionId),
      () => setPlayingAudioId(null),
      () => setPlayingAudioId(null)
    );
  };

  const handlePlayRewardAudio = (reward: Reward) => {
    const actionId = `reward-${reward.id}`;
    if (playingAudioId === actionId) {
      speechManager.stop();
      setPlayingAudioId(null);
      return;
    }

    const loc = getLocalizedReward(reward, lang);
    setLumiCustomBubble(
      lang === 'en-US'
        ? `Reward: "${loc.title}" (${reward.costStars} stars)`
        : `Recompensa: "${loc.title}" (${reward.costStars} estrelas)`
    );

    const started = speechManager.speakReward(
      reward,
      lang,
      () => setPlayingAudioId(actionId),
      () => setPlayingAudioId(null),
      () => setPlayingAudioId(null)
    );

    if (started) {
      setPlayingAudioId(actionId);
    }
  };

  const handleRedeem = async (reward: Reward) => {
    setRedeemingRewardId(reward.id);
    setActionError(null);
    const idempotencyKey = `red:${activeChild.id}:${reward.id}:${snapshot.redemptions.length}`;
    try {
      const res = await api.redeemReward(reward.id, activeChild.id, idempotencyKey);
      onRefresh(res.snapshot);
      const loc = getLocalizedReward(reward, lang);
      setLumiCustomBubble(
        lang === 'en-US'
          ? `Woohoo! You requested "${loc.title}"! Ask your parents to approve it!`
          : `Oba! Você pediu "${loc.title}"! Avise seus pais para aprovarem!`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Não foi possível solicitar o resgate.');
    } finally {
      setRedeemingRewardId(null);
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

  const heroGradient = THEME_GRADIENTS[activeChild.themeColor] || THEME_GRADIENTS.amber;

  // Filtra recompensas disponíveis e autorizadas para esta criança
  const visibleRewards = snapshot.rewards.filter(
    (r) =>
      r.available &&
      (r.authorizedChildId === 'all' || r.authorizedChildId === activeChild.id)
  );

  return (
    <div className="space-y-6 md:space-y-8 pb-16">
      {/* Celebration Modal */}
      {celebration && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in zoom-in-95 duration-200"
        >
          <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-amber-400 via-orange-400 to-amber-500 p-6 md:p-8 text-center text-white shadow-2xl border border-white/30">
            <div className="mx-auto mb-3 flex items-center justify-center">
              <LumiMascot expression="celebrating" size="xl" lang={lang} />
            </div>
            <h3 className="text-2xl font-black font-heading tracking-tight">
              {t('congratsTitle')}
            </h3>
            <p className="mt-1 text-xs md:text-sm font-medium text-amber-100">
              {t('congratsSubtitle')}
            </p>
            <p className="mt-1 font-bold text-base md:text-lg text-white">
              "{celebration.missionTitle}"
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-2.5 text-amber-600 font-black text-xl shadow-lg font-mono-numbers">
              <Star className="h-6 w-6 fill-amber-500 text-amber-500" />
              <span>+{celebration.stars} {t('stars').toUpperCase()}!</span>
            </div>
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setCelebration(null)}
                className="w-full min-h-[48px] py-3 rounded-2xl bg-white/20 hover:bg-white/30 font-bold text-sm tracking-wide transition active:scale-95"
              >
                {t('continueConquering')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Kid Card with Lumi Mascot & Personalized Theme Color */}
      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${heroGradient} p-5 md:p-7 text-white shadow-xl`}>
        <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6">
          {/* Child Identity & Photo */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left w-full lg:w-auto">
            {activeChild.photoUrl ? (
              <img
                src={activeChild.photoUrl}
                alt={activeChild.name}
                className="h-20 w-20 md:h-22 md:w-22 shrink-0 rounded-3xl object-cover shadow-lg border-3 border-white/60"
              />
            ) : (
              <div className="flex h-20 w-20 md:h-22 md:w-22 shrink-0 items-center justify-center rounded-3xl bg-white/25 backdrop-blur-sm text-4xl shadow-inner border-2 border-white/40">
                {getAvatarEmoji(activeChild.avatarId)}
              </div>
            )}

            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold backdrop-blur-md uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5" />
                {t('kidMode')} {activeChild.age ? `• ${activeChild.age} ${t('childAgeSuffix')}` : ''}
              </div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-black mt-1 font-heading leading-tight break-words text-balance">
                {t('hello')}, {activeChild.name}! ✨
              </h2>
              <p className="text-xs md:text-sm text-white/90 font-medium max-w-md mt-0.5 text-pretty">
                {activeDialogue}
              </p>
            </div>
          </div>

          {/* Lumi Mascot Interactive Card & Big Star Balance */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full lg:w-auto">
            <div className="flex items-center gap-3 bg-white/20 backdrop-blur-md px-4 py-2.5 rounded-3xl border border-white/30 shadow-md">
              <LumiMascot
                expression={lumiExpression}
                size="md"
                lang={lang}
                interactive
                onClick={handleTapLumi}
              />
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={handlePlayNextMission}
                  className={`min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-black shadow-xs transition active:scale-95 ${
                    isPlayingNextTask
                      ? 'bg-amber-300 text-amber-950 animate-pulse'
                      : 'bg-white text-amber-900 hover:bg-amber-50'
                  }`}
                >
                  {isPlayingNextTask ? (
                    <>
                      <VolumeX className="h-4 w-4 shrink-0" />
                      <span>{t('listeningToLumi')}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>{t('askLumiNextMission')}</span>
                    </>
                  )}
                </button>
                <span className="text-[10px] text-white/80 text-center font-medium">
                  {t('lumiTapHint')}
                </span>
              </div>
            </div>

            {/* Big Star Balance Counter */}
            <div className="flex items-center gap-3.5 bg-white/20 backdrop-blur-md px-5 py-3.5 rounded-3xl border border-white/30 shadow-lg shrink-0">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300 text-amber-900 shadow-md">
                <Star className="h-7 w-7 fill-amber-500 text-amber-500" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/90">
                  {t('yourTreasure')}
                </div>
                <div className="text-2xl md:text-3xl font-black text-white font-mono-numbers tracking-tight">
                  {starBalance} <span className="text-base font-bold">{t('stars')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Daily progress bar */}
        <div className="mt-5 pt-4 border-t border-white/20">
          <div className="flex items-center justify-between text-xs font-bold mb-2">
            <span className="flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-yellow-200" />
              {t('dayProgress')}: {completedCount} / {totalCount} {t('missionsDone')}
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
        <div
          role="alert"
          className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-700 flex items-center justify-between gap-3"
        >
          <span className="break-words">{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-xs font-bold uppercase hover:underline shrink-0 min-h-[44px] px-3"
          >
            OK
          </button>
        </div>
      )}

      {/* MISSIONS SECTION */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-800 font-heading flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              {t('todaysMissions')}
            </h3>
            <p className="text-xs text-slate-500">
              {t('todaysMissionsDesc')}
            </p>
          </div>

          {/* Category Filter Pills (Responsive scrollable) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full -mx-4 px-4 sm:mx-0 sm:px-0">
            {categoryOptions.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`min-h-[44px] py-2 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap active:scale-95 transition shrink-0 ${
                  selectedCategory === cat.key
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {filteredMissions.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 md:p-12 text-center">
            <div className="mx-auto mb-3 flex items-center justify-center">
              <LumiMascot expression="idle" size="lg" lang={lang} />
            </div>
            <h4 className="text-base font-bold text-slate-700">
              {t('emptyMissionsCategory')}
            </h4>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {t('emptyMissionsHint')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMissions.map((mission) => {
              // Busca registros de hoje para esta missão, priorizando conclusões ativas (aprovadas/pendentes) sobre recusadas anteriores
              const missionTodayRecords = snapshot.completions.filter(
                (c) =>
                  c.missionId === mission.id &&
                  c.childId === activeChild.id &&
                  c.dateKey === dateKey
              );
              const activeRecord = missionTodayRecords.find((c) => c.status !== 'rejected');
              const lastRejectedRecord =
                !activeRecord && missionTodayRecords.length > 0
                  ? missionTodayRecords[missionTodayRecords.length - 1]
                  : undefined;

              const isCompleted = Boolean(activeRecord && activeRecord.status === 'approved');
              const isPending = Boolean(activeRecord && activeRecord.status === 'pending_approval');
              const isSpeaking = playingAudioId === mission.id;
              const localized = getLocalizedMission(mission, lang);

              return (
                <div
                  key={mission.id}
                  className={`relative flex flex-col justify-between rounded-3xl border p-4 sm:p-5 transition-all duration-200 ${
                    isSpeaking
                      ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-50/40 shadow-md'
                      : isCompleted
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : isPending
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-white border-slate-200 hover:border-amber-300 hover:shadow-md'
                  }`}
                >
                  <div>
                    {/* Top Row: Category, Time, Audio Read Button */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 mb-2.5">
                      <span className="inline-flex items-center rounded-xl bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                        {getLocalizedCategory(mission.category, lang)}
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        {mission.scheduledTime && (
                          <span className="flex items-center gap-1 text-[11px] font-mono text-slate-400">
                            <Clock className="h-3 w-3" />
                            {mission.scheduledTime}
                          </span>
                        )}

                        {/* Read Aloud Button (min 44px touch height) */}
                        <button
                          type="button"
                          onClick={() => handlePlayAudio(mission)}
                          title={isSpeaking ? t('stopListening') : t('listenTask')}
                          aria-label={`${t('listenTask')}: ${localized.title}`}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition min-h-[44px] shrink-0 ${
                            isSpeaking
                              ? 'bg-amber-500 text-white animate-pulse shadow-sm'
                              : 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                          }`}
                        >
                          {isSpeaking ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" />
                              <span className="text-[11px]">{t('stopListening')}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5 text-amber-700" />
                              <span className="text-[11px]">{t('listenTask')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <h4 className="text-base font-bold text-slate-800 font-heading leading-snug break-words">
                      {localized.title}
                    </h4>
                    {localized.description && (
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed break-words">
                        {localized.description}
                      </p>
                    )}

                    {/* Gentle parent feedback note if present */}
                    {(activeRecord?.reviewNote || lastRejectedRecord?.reviewNote) && (
                      <div className="mt-2.5 rounded-xl bg-amber-50/90 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-1.5">
                        <MessageCircleHeart className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>{t('parentFeedbackLabel')}</strong>{' '}
                          {activeRecord?.reviewNote || lastRejectedRecord?.reviewNote}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Bottom Row: Stars & Completion Action */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 text-amber-500 font-black text-sm font-mono-numbers shrink-0">
                      <Star className="h-4 w-4 fill-amber-500" />
                      <span>+{mission.starsReward}</span>
                    </div>

                    {isCompleted ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs whitespace-nowrap min-h-[44px]">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{t('completedBadge')}</span>
                      </div>
                    ) : isPending ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs animate-pulse whitespace-nowrap min-h-[44px]">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{t('awaitingApproval')}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingMissionId === mission.id}
                        onClick={() => handleComplete(mission)}
                        className="min-h-[44px] py-2 px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs shadow-md hover:from-amber-600 hover:to-orange-600 active:scale-95 transition flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {loadingMissionId === mission.id
                            ? '...'
                            : lastRejectedRecord
                            ? t('tryAgainMission')
                            : t('completeMission')}
                        </span>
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
      <div className="pt-6 border-t border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-800 font-heading flex items-center gap-2">
              <Gift className="h-5 w-5 text-orange-500" />
              {t('rewardShop')}
            </h3>
            <p className="text-xs text-slate-500">
              {t('rewardShopDesc')}
            </p>
          </div>
        </div>

        {visibleRewards.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
            {t('emptyRewards')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {visibleRewards.map((reward) => {
              const limitReached =
                typeof reward.redemptionLimit === 'number' &&
                reward.redemptionLimit > 0 &&
                reward.redemptionsCount >= reward.redemptionLimit;
              const canAfford = starBalance >= reward.costStars && !limitReached;
              const isRedeeming = redeemingRewardId === reward.id;
              const isSpeakingReward = playingAudioId === `reward-${reward.id}`;
              const localizedReward = getLocalizedReward(reward, lang);

              return (
                <div
                  key={reward.id}
                  className={`flex flex-col justify-between rounded-3xl border p-5 transition ${
                    isSpeakingReward
                      ? 'border-orange-400 bg-orange-50/40 shadow-md ring-2 ring-orange-300'
                      : 'border-slate-200 bg-white shadow-xs hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 text-2xl shadow-inner">
                        🎁
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Audio button for reward (min 44px touch height) */}
                        <button
                          type="button"
                          onClick={() => handlePlayRewardAudio(reward)}
                          title={isSpeakingReward ? t('stopListeningReward') : t('listenReward')}
                          aria-label={`${t('listenReward')}: ${localizedReward.title}`}
                          className={`flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold transition min-h-[44px] ${
                            isSpeakingReward
                              ? 'bg-orange-500 text-white animate-pulse'
                              : 'bg-orange-50 text-orange-700 hover:bg-orange-100 border border-orange-200'
                          }`}
                        >
                          {isSpeakingReward ? (
                            <>
                              <VolumeX className="h-3.5 w-3.5" />
                              <span className="text-[10px]">{t('stopListeningReward')}</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3.5 w-3.5" />
                              <span className="text-[10px]">{t('listenReward')}</span>
                            </>
                          )}
                        </button>

                        <div className="inline-flex items-center gap-1 rounded-2xl bg-amber-50 px-3 py-1 font-mono-numbers font-black text-amber-600 text-sm border border-amber-100">
                          <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                          <span>{reward.costStars}</span>
                        </div>
                      </div>
                    </div>

                    <h4 className="text-base font-bold text-slate-800 font-heading">
                      {localizedReward.title}
                    </h4>
                    {localizedReward.description && (
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">
                        {localizedReward.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      disabled={!canAfford || isRedeeming}
                      onClick={() => handleRedeem(reward)}
                      className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition active:scale-95 shadow-xs ${
                        canAfford
                          ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-600 hover:to-amber-600'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {isRedeeming
                          ? '...'
                          : canAfford
                          ? t('redeemReward')
                          : `${t('missingStars')} ${Math.max(0, reward.costStars - starBalance)} ${t('stars')}`}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* RECENT REDEMPTIONS */}
      {snapshot.redemptions.filter((r) => r.childId === activeChild.id).length > 0 && (
        <div className="rounded-3xl bg-white border border-slate-200 p-5 md:p-6 shadow-xs">
          <h4 className="text-sm font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-slate-400" />
            {t('recentRedemptions')}
          </h4>
          <div className="space-y-2">
            {snapshot.redemptions
              .filter((r) => r.childId === activeChild.id)
              .slice(0, 6)
              .map((red) => (
                <div
                  key={red.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs gap-2"
                >
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-800">{red.rewardTitle}</span>
                      <span className="font-mono text-amber-600 font-black">
                        ★ {red.costStars}
                      </span>
                    </div>
                    {red.responseNote && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {t('parentFeedbackLabel')} {red.responseNote}
                      </p>
                    )}
                  </div>

                  <div>
                    {red.status === 'requested' && (
                      <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-700 font-bold">
                        {t('awaitingApproval')}
                      </span>
                    )}
                    {red.status === 'approved' && (
                      <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 font-bold">
                        {t('statusApprovedPendingDelivery')}
                      </span>
                    )}
                    {red.status === 'delivered' && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                        {t('statusDeliveredBadge')}
                      </span>
                    )}
                    {(red.status === 'rejected' || red.status === 'cancelled') && (
                      <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold">
                        {t('statusRefundedBadge')}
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
