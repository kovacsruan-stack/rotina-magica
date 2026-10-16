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
  Lock
} from 'lucide-react';
import type {
  ChildProfile,
  FamilySnapshot,
  Mission,
  Reward
} from '../domain/types.ts';
import {
  calculateChildStarBalance,
  getMissionDateKey,
  hasDuplicateCompletionForDate,
  isMissionScheduledForToday,
  isMissionUnlockedAt
} from '../domain/rules.ts';
import { getLocalizedMission, getLocalizedReward, getLocalizedCategory, getRewardIcon } from '../domain/localization.ts';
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
  const [clockNow, setClockNow] = useState<Date>(() => new Date());

  // Stop any active speech on unmount or child switch
  useEffect(() => {
    speechManager.stop();
    setPlayingAudioId(null);
    return () => {
      speechManager.stop();
    };
  }, [activeChild.id]);

  // Keep scheduled missions unlocking without requiring a page refresh.
  useEffect(() => {
    const hasTimedMissions = snapshot.missions.some(
      (mission) =>
        mission.status === 'active' &&
        Boolean(mission.scheduledTime) &&
        (mission.childId === 'all' || mission.childId === activeChild.id)
    );
    if (!hasTimedMissions) return;

    const intervalId = window.setInterval(() => setClockNow(new Date()), 15_000);
    return () => window.clearInterval(intervalId);
  }, [snapshot.missions, activeChild.id]);

  const starBalance = calculateChildStarBalance(
    snapshot.transactions,
    activeChild.id,
    snapshot.family.id
  );

  const today = clockNow;

  // Keep tasks visible before their scheduled time, but mark them as locked.
  // Missions without a time are available throughout the entire day.
  const childMissions = snapshot.missions.filter((m) => {
    if (m.status !== 'active') return false;
    const matchesChild = m.childId === 'all' || m.childId === activeChild.id;
    return matchesChild && isMissionScheduledForToday(m, today);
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

  // Each mission may carry its own timezone, so count completion by its local date.
  const completedCount = childMissions.filter((mission) =>
    hasDuplicateCompletionForDate(
      snapshot.completions,
      mission.id,
      activeChild.id,
      getMissionDateKey(mission, today)
    )
  ).length;
  const totalCount = childMissions.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const isAllDone = totalCount > 0 && completedCount >= totalCount;

  // Primeira missão pendente do dia para a Lumi anunciar
  const pendingMissions = childMissions.filter((mission) =>
    !hasDuplicateCompletionForDate(
      snapshot.completions,
      mission.id,
      activeChild.id,
      getMissionDateKey(mission, today)
    )
  );
  const nextPendingMission =
    pendingMissions.find((mission) => isMissionUnlockedAt(mission, today)) ||
    pendingMissions[0];
  const nextMissionIsUnlocked = nextPendingMission
    ? isMissionUnlockedAt(nextPendingMission, today)
    : false;

  // Determine Lumi mascot expression and dialogue
  let lumiExpression: LumiExpression = 'happy';
  let lumiDialogue = `${t('hello')}, ${activeChild.name}! ${t('readyForMissions')}`;

  if (totalCount === 0) {
    lumiExpression = 'idle';
    lumiDialogue = t('noMissionsScheduledToday');
  } else if (isAllDone) {
    lumiExpression = 'all-done';
    lumiDialogue = t('allMissionsDoneCheer');
  } else if (nextPendingMission) {
    lumiExpression = completedCount > 0 ? 'encouraging' : 'happy';
    const localizedNext = getLocalizedMission(nextPendingMission, lang);
    if (!nextMissionIsUnlocked && nextPendingMission.scheduledTime) {
      lumiDialogue = lang === 'en-US'
        ? `Our next mission unlocks at ${nextPendingMission.scheduledTime}. You can get ready!`
        : `Nossa próxima missão será liberada às ${nextPendingMission.scheduledTime}. Vamos nos preparar!`;
    } else {
      lumiDialogue =
        lang === 'en-US'
          ? `Next: "${localizedNext.title}"! Tap button to hear me!`
          : `Próxima: "${localizedNext.title}"! Toque no botão para me ouvir!`;
    }
  }

  const isPlayingNextTask = nextPendingMission ? playingAudioId === `lumi-next-${nextPendingMission.id}` : playingAudioId === 'lumi-cheer';

  const handleComplete = async (mission: Mission) => {
    speechManager.stop();
    setPlayingAudioId(null);
    setLoadingMissionId(mission.id);
    setActionError(null);
    try {
      const missionDateKey = getMissionDateKey(mission, new Date());
      const res = await api.completeMission(mission.id, activeChild.id, missionDateKey);
      onRefresh(res.snapshot);
      const loc = getLocalizedMission(mission, lang);
      setCelebration({
        missionTitle: loc.title,
        stars: mission.starsReward
      });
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

    const started = speechManager.speakMission(
      mission,
      lang,
      () => setPlayingAudioId(mission.id),
      () => setPlayingAudioId(null),
      () => {
        setPlayingAudioId(null);
        setActionError(lang === 'en-US' ? 'Voice playback is not supported in this browser.' : 'A reprodução de voz não está disponível neste navegador.');
      }
    );

    if (started) {
      setPlayingAudioId(mission.id);
    }
  };

  const handlePlayNextMission = () => {
    if (!nextPendingMission) {
      if (isAllDone) {
        speechManager.speakCheer(
          activeChild.name,
          lang === 'en-US'
            ? `Congratulations ${activeChild.name}! You finished all your missions today! You are a superstar!`
            : `Parabéns ${activeChild.name}! Você completou todas as missões de hoje! Você é um campeão das estrelas!`,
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

    speechManager.speakNextMission(
      nextPendingMission,
      activeChild.name,
      lang,
      () => setPlayingAudioId(actionId),
      () => setPlayingAudioId(null),
      () => {
        setPlayingAudioId(null);
        setActionError(lang === 'en-US' ? 'Voice playback is not supported in this browser.' : 'A reprodução de voz não está disponível neste navegador.');
      }
    );
  };

  const handlePlayRewardAudio = (reward: Reward) => {
    const actionId = `reward-${reward.id}`;
    if (playingAudioId === actionId) {
      speechManager.stop();
      setPlayingAudioId(null);
      return;
    }

    const started = speechManager.speakReward(
      reward,
      lang,
      () => setPlayingAudioId(actionId),
      () => setPlayingAudioId(null),
      () => {
        setPlayingAudioId(null);
        setActionError(lang === 'en-US' ? 'Voice playback is not supported in this browser.' : 'A reprodução de voz não está disponível neste navegador.');
      }
    );

    if (started) {
      setPlayingAudioId(actionId);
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
    <div className="space-y-6 md:space-y-8 pb-16">
      {/* Celebration Modal */}
      {celebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in zoom-in-95 duration-200">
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
                className="w-full py-3 rounded-2xl bg-white/20 hover:bg-white/30 font-bold text-sm tracking-wide transition active:scale-95"
              >
                {t('continueConquering')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero Kid Card with Lumi Mascot */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 p-5 md:p-7 text-white shadow-xl shadow-amber-200/50">
        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Child Identity & Photo */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left w-full md:w-auto">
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
              <p className="text-xs md:text-sm text-amber-100 font-medium max-w-md mt-0.5 text-pretty">
                {t('readyForMissions')}
              </p>
            </div>
          </div>

          {/* Lumi Mascot Interactive Card & Big Star Balance */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full md:w-auto">
            {/* Lumi interactive greeting & next task speaker (Responsive on mobile & desktop) */}
            <div className="flex items-center gap-3 bg-white/20 backdrop-blur-md px-4 py-2.5 rounded-3xl border border-white/30 shadow-md">
              <LumiMascot expression={lumiExpression} size="md" lang={lang} />
              <button
                type="button"
                onClick={handlePlayNextMission}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-black shadow-xs transition active:scale-95 ${
                  isPlayingNextTask
                    ? 'bg-amber-300 text-amber-950 animate-pulse'
                    : 'bg-white text-amber-800 hover:bg-amber-50'
                }`}
              >
                {isPlayingNextTask ? (
                  <>
                    <VolumeX className="h-4 w-4" />
                    <span>{t('listeningToLumi')}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-amber-600" />
                    <span>{t('askLumiNextMission')}</span>
                  </>
                )}
              </button>
            </div>

            {/* Big Star Balance Counter */}
            <div className="flex items-center gap-3.5 bg-white/20 backdrop-blur-md px-5 py-3.5 rounded-3xl border border-white/30 shadow-lg shrink-0">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-300 text-amber-900 shadow-md">
                <Star className="h-7 w-7 fill-amber-500 text-amber-500" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-100">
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
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-700 flex items-center justify-between gap-3">
          <span className="break-words">{actionError}</span>
          <button
            onClick={() => setActionError(null)}
            className="text-xs font-bold uppercase hover:underline shrink-0 min-h-[36px] px-2"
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
                className={`min-h-[38px] sm:min-h-[40px] py-1.5 px-3 sm:px-3.5 rounded-xl text-xs font-bold whitespace-nowrap active:scale-95 transition shrink-0 ${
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
              const missionDateKey = getMissionDateKey(mission, clockNow);
              const isCompleted = hasDuplicateCompletionForDate(
                snapshot.completions,
                mission.id,
                activeChild.id,
                missionDateKey
              );
              const completionRecord = snapshot.completions.find(
                (completion) =>
                  completion.missionId === mission.id &&
                  completion.childId === activeChild.id &&
                  completion.dateKey === missionDateKey
              );
              const isPending = completionRecord?.status === 'pending_approval';
              const isSpeaking = playingAudioId === mission.id;
              const isUnlocked = isMissionUnlockedAt(mission, clockNow);
              const localized = getLocalizedMission(mission, lang);

              return (
                <div
                  key={mission.id}
                  className={`relative flex flex-col justify-between rounded-3xl border p-4 sm:p-5 transition-all duration-200 ${
                    isSpeaking
                      ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-50/40 shadow-md'
                      : isCompleted && !isPending
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : isPending
                      ? 'bg-amber-50/70 border-amber-200'
                      : !isUnlocked
                      ? 'bg-slate-50 border-slate-200'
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

                        {/* Read Aloud Button */}
                        <button
                          type="button"
                          onClick={() => handlePlayAudio(mission)}
                          title={isSpeaking ? t('stopListening') : t('listenTask')}
                          aria-label={`${t('listenTask')}: ${localized.title}`}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition min-h-[36px] shrink-0 ${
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
                  </div>

                  {/* Bottom Row: Stars & Completion Action */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 text-amber-500 font-black text-sm font-mono-numbers shrink-0">
                      <Star className="h-4 w-4 fill-amber-500" />
                      <span>+{mission.starsReward}</span>
                    </div>

                    {isCompleted && !isPending ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs whitespace-nowrap min-h-[40px]">
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>{t('completedBadge')}</span>
                      </div>
                    ) : isPending ? (
                      <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-xs animate-pulse whitespace-nowrap min-h-[40px]">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>{t('awaitingApproval')}</span>
                      </div>
                    ) : !isUnlocked ? (
                      <button
                        type="button"
                        disabled
                        aria-label={lang === 'en-US'
                          ? `Available at ${mission.scheduledTime}`
                          : `Disponível às ${mission.scheduledTime}`}
                        className="min-h-[44px] py-2 px-3 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-not-allowed"
                      >
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {lang === 'en-US' ? 'Available at' : 'Disponível às'} {mission.scheduledTime}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingMissionId === mission.id}
                        onClick={() => handleComplete(mission)}
                        className="min-h-[44px] py-2 px-3.5 sm:px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs shadow-md hover:from-amber-600 hover:to-orange-600 active:scale-95 transition flex items-center justify-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>{loadingMissionId === mission.id ? '...' : t('completeMission')}</span>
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

        {snapshot.rewards.filter((r) => r.available).length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-slate-400 text-xs">
            {t('emptyRewards')}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {snapshot.rewards
              .filter((r) => r.available)
              .map((reward) => {
                const canAfford = starBalance >= reward.costStars;
                const isLimitReached = typeof reward.redemptionLimit === 'number' &&
                  reward.redemptionLimit > 0 &&
                  reward.redemptionsCount >= reward.redemptionLimit;
                const isRedeeming = redeemingRewardId === reward.id;
                const isSpeakingReward = playingAudioId === `reward-${reward.id}`;
                const localizedReward = getLocalizedReward(reward, lang);

                return (
                  <div
                    key={reward.id}
                    className={`flex flex-col justify-between rounded-3xl border p-5 transition ${
                      isLimitReached
                        ? 'border-slate-200 bg-slate-50 opacity-75'
                        : isSpeakingReward
                          ? 'border-orange-400 bg-orange-50/40 shadow-md ring-2 ring-orange-300'
                          : 'border-slate-200 bg-white shadow-xs hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 text-2xl shadow-inner" aria-hidden="true">
                          {getRewardIcon(reward.icon)}
                        </div>
                        <div className="flex items-center gap-2">
                          {/* Audio button for reward */}
                          <button
                            type="button"
                            onClick={() => handlePlayRewardAudio(reward)}
                            title={isSpeakingReward ? t('stopListeningReward') : t('listenReward')}
                            aria-label={`${t('listenReward')}: ${localizedReward.title}`}
                            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition min-h-[36px] ${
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
                        disabled={!canAfford || isLimitReached || isRedeeming}
                        onClick={() => handleRedeem(reward)}
                        className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition active:scale-95 shadow-xs ${
                          canAfford && !isLimitReached
                            ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-600 hover:to-amber-600'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          {isRedeeming
                            ? '...'
                            : isLimitReached
                              ? t('rewardSoldOut')
                              : canAfford
                                ? t('redeemReward')
                                : `${t('missingStars')} ${reward.costStars - starBalance} ${t('stars')}`}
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
              .slice(0, 5)
              .map((red) => (
                <div
                  key={red.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs gap-2"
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
                    {red.status === 'rejected' && (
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
