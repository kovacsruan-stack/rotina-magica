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
  MessageCircleHeart,
  Lock,
  Shirt,
  ShoppingBag
} from 'lucide-react';
import type {
  ChildProfile,
  FamilySnapshot,
  Mission,
  Reward
} from '../domain/types.ts';
import { calculateChildStarBalance, hasDuplicateCompletionForDate } from '../domain/rules.ts';
import { getLocalizedMission, getLocalizedReward, getLocalizedCategory } from '../domain/localization.ts';
import { api } from '../api.ts';
import { LumiMascot, LumiExpression } from './LumiMascot.tsx';
import { LumiShopModal } from './LumiShopModal.tsx';
import { speechManager } from '../utils/speech.ts';
import { sfx } from '../utils/sfx.ts';
import { AudioDiagnosticBadge } from './AudioDiagnosticBadge.tsx';
import { useI18n } from '../i18n/index.ts';
import { calculateChildStreak, calculateWeeklyActivity, evaluateChildBadges } from '../domain/insights.ts';

interface KidViewProps {
  snapshot: FamilySnapshot;
  activeChild: ChildProfile;
  onRefresh: (newSnapshot: FamilySnapshot) => void;
  onRequestParentArea: () => void;
}


const getMissionArtwork = (mission: Mission) => {
  const searchable = `${mission.category} ${mission.title}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/dente|escov|higiene|tooth|brush/.test(searchable)) {
    return { src: '/images/reference/tooth.png', emoji: '🪥', background: 'bg-emerald-50' };
  }
  if (/cama|quarto|organiz|bed|room|arrumar/.test(searchable)) {
    return { src: '/images/reference/bed.png', emoji: '🛏️', background: 'bg-amber-50' };
  }
  if (/livro|estud|ler|leitura|book|read/.test(searchable)) {
    return { src: '/images/reference/book.png', emoji: '📚', background: 'bg-sky-50' };
  }
  if (/saude|saúde|health|agua|água|water|movimento|exercise/.test(searchable)) {
    return { src: null, emoji: '💚', background: 'bg-emerald-50' };
  }
  if (/autonomia|independent|responsabilidade/.test(searchable)) {
    return { src: null, emoji: '🌱', background: 'bg-lime-50' };
  }
  return { src: null, emoji: '✨', background: 'bg-violet-50' };
};

export const KidView: React.FC<KidViewProps> = ({
  snapshot,
  activeChild,
  onRefresh,
  onRequestParentArea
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
  const [isShopModalOpen, setIsShopModalOpen] = useState(false);
  const [isSfxMuted, setIsSfxMuted] = useState(() => sfx.isMuted());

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
  const childStreak = calculateChildStreak(activeChild.id, snapshot.completions, today);
  const weeklyActivity = calculateWeeklyActivity(activeChild.id, snapshot.missions, snapshot.completions, lang, today);
  const childBadges = evaluateChildBadges(activeChild, snapshot, today);
  const unlockedBadges = childBadges.filter((badge) => badge.unlocked);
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

  const [lumiTapExpression, setLumiTapExpression] = useState<LumiExpression | null>(null);

  // Determine Lumi mascot expression and dialogue
  let lumiExpression: LumiExpression = 'happy';
  let defaultDialogue = `${t('hello')}, ${activeChild.name}! ${t('readyForMissions')}`;

  if (celebration) {
    lumiExpression = 'celebrating';
  } else if (lumiTapExpression) {
    lumiExpression = lumiTapExpression;
  } else if (playingAudioId) {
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
    sfx.playLumiPop();
    const tapExpressions: LumiExpression[] = ['curious', 'surprised', 'encouraging', 'happy'];
    const nextExp = tapExpressions[lumiTipIndex % tapExpressions.length];
    setLumiTapExpression(nextExp);
    setTimeout(() => setLumiTapExpression(null), 3500);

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
      sfx.playCelebrationFanfare();
      sfx.playStarChime();
      onRefresh(res.snapshot);
      const loc = getLocalizedMission(mission, lang);
      setCelebration({
        missionTitle: loc.title,
        stars: mission.starsReward
      });
      const cheerMsg =
        lang === 'en-US'
          ? `Yay! You finished "${loc.title}" and earned ${mission.starsReward} magical stars! So proud of you!`
          : `Oba! Você concluiu "${loc.title}" e ganhou ${mission.starsReward} estrelas mágicas! Parabéns!`;
      setLumiCustomBubble(cheerMsg);
      speechManager.speakCheer(
        activeChild.name,
        cheerMsg,
        lang,
        () => setPlayingAudioId('celebration-cheer'),
        () => setPlayingAudioId(null),
        () => setPlayingAudioId(null)
      );
      setTimeout(() => setCelebration(null), 4200);
    } catch (err) {
      setLumiTapExpression('gentle-sad');
      setTimeout(() => setLumiTapExpression(null), 3500);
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
      sfx.playPurchaseMagic();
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
          <div className="mission-celebration relative w-full max-w-sm rounded-3xl bg-gradient-to-b from-amber-400 via-orange-400 to-amber-500 p-6 md:p-8 text-center text-white shadow-2xl border border-white/30">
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

      {/* Hero — Lumi protagonista alinhada com o cartão, cenário customizado e progresso diário integrado */}
      {(() => {
        const sceneryId = activeChild.lumiCustomization?.equippedScenery || 'cozy_room';
        const sceneryTheme =
          sceneryId === 'enchanted_forest'
            ? {
                bg: 'bg-gradient-to-br from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0] shadow-emerald-200/50 border-emerald-200',
                blur1: 'bg-emerald-300/30',
                blur2: 'bg-teal-300/30',
                badge: 'bg-emerald-100 text-emerald-800'
              }
            : sceneryId === 'space_galaxy'
            ? {
                bg: 'bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#312E81] shadow-indigo-950/50 border-indigo-500/30',
                blur1: 'bg-purple-600/30',
                blur2: 'bg-indigo-600/30',
                badge: 'bg-indigo-900/60 text-indigo-200 border border-indigo-400/40'
              }
            : sceneryId === 'dream_park'
            ? {
                bg: 'bg-gradient-to-br from-[#FEF9C3] via-[#E0F2FE] to-[#FCE7F3] shadow-pink-200/50 border-sky-200',
                blur1: 'bg-pink-300/30',
                blur2: 'bg-sky-300/30',
                badge: 'bg-pink-100 text-pink-800'
              }
            : {
                bg: 'bg-gradient-to-br from-[#FFF9EE] via-[#FFF4DB] to-[#FFEAB8] shadow-amber-200/50 border-amber-100',
                blur1: 'bg-yellow-200/25',
                blur2: 'bg-orange-300/30',
                badge: 'bg-amber-100 text-amber-800'
              };

        return (
          <section className={`relative isolate overflow-hidden rounded-[2rem] shadow-lg border transition-all duration-500 ${sceneryTheme.bg}`}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {sceneryId === 'enchanted_forest' ? (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-sky-200/75 via-emerald-100/55 to-emerald-800/30" />
                  <div className="absolute inset-x-0 bottom-0 h-[42%] bg-gradient-to-t from-emerald-950/35 to-emerald-700/10" />
                  <div className="absolute -left-5 bottom-[12%] text-[6rem] leading-none opacity-70 sm:text-[8rem]">??</div>
                  <div className="absolute left-[13%] bottom-[8%] text-[4.5rem] leading-none opacity-60 sm:text-[6rem]">??</div>
                  <div className="absolute right-[12%] bottom-[9%] text-[5rem] leading-none opacity-65 sm:text-[7rem]">??</div>
                  <div className="absolute -right-4 bottom-[10%] text-[6rem] leading-none opacity-75 sm:text-[8rem]">??</div>
                  <div className="absolute left-[30%] top-[12%] h-2 w-2 rounded-full bg-yellow-200 shadow-[0_0_16px_6px_rgba(253,224,71,0.65)]" />
                  <div className="absolute right-[30%] top-[25%] h-1.5 w-1.5 rounded-full bg-yellow-100 shadow-[0_0_14px_5px_rgba(254,240,138,0.65)]" />
                  <div className="absolute left-[60%] top-[18%] h-2 w-2 rounded-full bg-amber-200 shadow-[0_0_16px_6px_rgba(253,224,71,0.55)]" />
                </>
              ) : sceneryId === 'space_galaxy' ? (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-slate-950 via-indigo-950 to-violet-900" />
                  <div className="absolute right-[14%] top-[12%] h-16 w-16 rounded-full bg-gradient-to-br from-indigo-100 via-violet-200 to-slate-300 shadow-[0_0_35px_12px_rgba(196,181,253,0.35)] sm:h-20 sm:w-20" />
                  <div className="absolute left-[12%] top-[18%] h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_10px_3px_rgba(255,255,255,0.8)]" />
                  <div className="absolute left-[42%] top-[10%] h-1 w-1 rounded-full bg-amber-200 shadow-[0_0_8px_2px_rgba(253,230,138,0.8)]" />
                  <div className="absolute left-[67%] top-[38%] h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_10px_3px_rgba(255,255,255,0.7)]" />
                  <div className="absolute left-[20%] top-[52%] h-1 w-1 rounded-full bg-violet-100 shadow-[0_0_8px_2px_rgba(221,214,254,0.8)]" />
                  <div className="absolute right-[22%] top-[62%] h-1.5 w-1.5 rounded-full bg-amber-100 shadow-[0_0_10px_3px_rgba(254,243,199,0.7)]" />
                  <Sparkles className="absolute left-[48%] top-[28%] h-5 w-5 text-white/90" />
                  <Sparkles className="absolute left-[75%] top-[18%] h-4 w-4 text-violet-100/90" />
                </>
              ) : sceneryId === 'dream_park' ? (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-sky-300 via-sky-100 to-emerald-100" />
                  <div className="absolute right-[12%] top-[10%] h-12 w-12 rounded-full bg-amber-200 shadow-[0_0_28px_10px_rgba(253,230,138,0.45)] sm:h-16 sm:w-16" />
                  <div className="absolute left-[8%] top-[18%] h-8 w-24 rounded-full bg-white/90 blur-[1px] sm:w-32" />
                  <div className="absolute left-[14%] top-[14%] h-8 w-16 rounded-full bg-white/90 blur-[1px] sm:w-20" />
                  <div className="absolute right-[30%] top-[30%] h-6 w-20 rounded-full bg-white/85 blur-[1px] sm:w-28" />
                  <div className="absolute inset-x-0 bottom-0 h-[35%] rounded-t-[50%] bg-gradient-to-t from-emerald-500/65 to-lime-300/45" />
                  <div className="absolute left-[12%] bottom-[18%] text-4xl sm:text-5xl">??</div>
                  <div className="absolute right-[15%] bottom-[16%] text-4xl sm:text-5xl">??</div>
                  <div className="absolute left-[42%] bottom-[12%] text-3xl sm:text-4xl">??</div>
                  <div className="absolute left-[40%] top-[28%] h-14 w-24 rounded-t-full border-t-[7px] border-l-[7px] border-r-[7px] border-pink-400/80 sm:h-20 sm:w-32" />
                  <div className="absolute left-[44%] top-[35%] h-10 w-16 rounded-t-full border-t-[6px] border-l-[6px] border-r-[6px] border-yellow-300/90 sm:h-14 sm:w-24" />
                </>
              ) : (
                <>
                  <div className={`absolute -right-16 -top-20 h-64 w-64 rounded-full blur-3xl pointer-events-none ${sceneryTheme.blur1}`} />
                  <div className={`absolute -bottom-20 left-1/4 h-52 w-52 rounded-full blur-3xl pointer-events-none ${sceneryTheme.blur2}`} />
                  <Sparkles className="absolute left-[48%] top-8 h-5 w-5 text-yellow-100/70 pointer-events-none" />
                  <Sparkles className="absolute right-8 top-1/3 h-4 w-4 text-yellow-100/60 pointer-events-none" />
                </>
              )}
            </div>

            <div className="relative grid items-center gap-3 px-4 pt-3 sm:px-6 sm:pt-5 lg:grid-cols-[0.95fr_1.05fr] lg:gap-6 lg:px-8 lg:pt-5">
              {/* Mascote 2D vetorial da Lumi: alinhamento equilibrado sem espaço vazio excessivo */}
              <div className="relative flex min-h-[190px] items-center justify-center sm:min-h-[230px] lg:min-h-[280px] p-1">
                <div aria-hidden="true" className="absolute bottom-2 h-3/4 w-3/4 rounded-full bg-yellow-200/30 blur-2xl pointer-events-none" />
                <div className="relative z-10 flex items-center justify-center">
                  <LumiMascot
                    expression={lumiExpression}
                    size="hero"
                    lang={lang}
                    customization={activeChild.lumiCustomization}
                    interactive
                    onClick={handleTapLumi}
                    className="drop-shadow-[0_12px_18px_rgba(124,45,18,0.15)]"
                  />
                </div>
                {/* Sombra de contato sutil aos pés da Lumi */}
                <div aria-hidden="true" className="absolute bottom-1 h-4 w-40 sm:w-52 lg:w-60 rounded-[50%] bg-amber-950/15 blur-sm pointer-events-none" />
              </div>

              {/* Cartão de boas-vindas */}
              <div className="relative z-10 pb-3 sm:pb-4 lg:py-3">
                <div className="rounded-[1.75rem] border border-white/70 bg-white/95 p-4 shadow-md shadow-orange-900/10 sm:p-6">
                  <div className={`mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide ${sceneryTheme.badge}`}>
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('kidMode')}
                  </div>
                  <h2 className="font-heading text-2xl font-black leading-tight tracking-tight text-orange-800 sm:text-3xl">
                    {t('hello')}, {activeChild.name}! <span aria-hidden="true">✨</span>
                  </h2>
                  <p aria-live="polite" className="mt-2.5 break-words text-sm font-medium leading-relaxed text-slate-700 sm:text-base">
                    {activeDialogue}
                  </p>

                  <button
                    type="button"
                    onClick={handlePlayNextMission}
                    className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-extrabold transition active:scale-[0.98] ${
                      isPlayingNextTask
                        ? 'bg-amber-200 text-amber-950'
                        : 'bg-gradient-to-r from-amber-400 to-orange-500 text-white shadow-md shadow-amber-200 hover:from-amber-500 hover:to-orange-600'
                    }`}
                  >
                    {isPlayingNextTask ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                    <span>{isPlayingNextTask ? t('listeningToLumi') : t('askLumiNextMission')}</span>
                  </button>

                  {/* Botoes da Lojinha da Lumi e Guarda-Roupa */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setIsShopModalOpen(true)}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-2 text-xs font-bold transition active:scale-95 shadow-2xs"
                    >
                      <ShoppingBag className="h-4 w-4 text-amber-700" />
                      <span>{lang === 'en-US' ? 'Lumi Shop' : 'Loja da Lumi'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsShopModalOpen(true)}
                      className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl bg-orange-100 hover:bg-orange-200 text-orange-900 px-3 py-2 text-xs font-bold transition active:scale-95 shadow-2xs"
                    >
                      <Shirt className="h-4 w-4 text-orange-700" />
                      <span>{lang === 'en-US' ? 'Wardrobe' : 'Guarda-Roupa'}</span>
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <button type="button" onClick={handleTapLumi} className="font-semibold text-orange-700 underline-offset-4 hover:underline">
                      {t('lumiTapHint')}
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = sfx.toggleMute();
                          setIsSfxMuted(next);
                        }}
                        title={isSfxMuted ? (lang === 'en-US' ? 'Unmute' : 'Ativar Sons') : (lang === 'en-US' ? 'Mute' : 'Silenciar Sons')}
                        className="flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-amber-700 transition"
                      >
                        {isSfxMuted ? <VolumeX className="h-3.5 w-3.5 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 text-amber-600" />}
                        <span>{isSfxMuted ? (lang === 'en-US' ? 'Muted' : 'Mudo') : (lang === 'en-US' ? 'SFX On' : 'Sons')}</span>
                      </button>
                      <AudioDiagnosticBadge />
                    </div>
                  </div>
                </div>
              </div>
            </div>

        {/* Progresso diário integrado ao rodapé do card da hero */}
        <div className="relative z-10 mx-3 mb-3 rounded-2xl border border-amber-100 bg-amber-50/95 p-3.5 shadow-xs sm:mx-6 sm:mb-4 sm:p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-amber-900 sm:text-sm">
            <span className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-orange-500" />
              {t('dayProgress')}
            </span>
            <span>{completedCount} / {totalCount} {t('missionsDone')}</span>
            <span className="ml-auto font-mono-numbers">{progressPercent}%</span>
          </div>
          <div
            className="h-3 overflow-hidden rounded-full bg-amber-200/80 p-0.5"
            role="progressbar"
            aria-label={t('dayProgress')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
          >
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-green-500 transition-all duration-500" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      </section>
        );
      })()}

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

      {/* PROGRESSO SEMANAL E CONQUISTAS: usa o histórico real do perfil ativo */}
      <section aria-labelledby="weekly-progress-title" className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 id="weekly-progress-title" className="flex items-center gap-2 text-lg font-extrabold text-slate-800">
                <Flame className="h-5 w-5 text-orange-500" />
                {lang === 'en-US' ? 'Your week' : 'Sua semana'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">{lang === 'en-US' ? 'Every small step counts. Keep your own pace!' : 'Cada pequeno passo conta. Continue no seu ritmo!'}</p>
            </div>
            <div className="shrink-0 rounded-2xl bg-orange-50 px-3 py-2 text-center">
              <div className="flex items-center justify-center gap-1 text-xl font-black text-orange-600"><Flame className="h-4 w-4" /> {childStreak.currentStreakDays}</div>
              <div className="text-[10px] font-bold text-orange-700">{lang === 'en-US' ? 'day streak' : 'dias seguidos'}</div>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2" role="list" aria-label={lang === 'en-US' ? 'Weekly routine activity' : 'Atividade da rotina na semana'}>
            {weeklyActivity.map((day) => (
              <div key={day.dateKey} role="listitem" className="min-w-0 text-center">
                <div className="mb-2 text-[10px] font-bold text-slate-500">{day.dayLabel}</div>
                <div className="mx-auto flex h-12 w-full max-w-10 items-end overflow-hidden rounded-xl bg-slate-100 p-1" title={lang === 'en-US' ? `${day.completedCount} of ${day.totalMissions} tasks` : `${day.completedCount} de ${day.totalMissions} tarefas`}>
                  <div className={`w-full rounded-lg transition-all ${day.ratePercentage >= 100 && day.totalMissions > 0 ? 'bg-emerald-500' : 'bg-sky-400'}`} style={{ height: `${day.ratePercentage}%`, minHeight: day.completedCount > 0 ? '4px' : '0px' }} />
                </div>
                <div className="mt-1 text-[10px] font-extrabold text-slate-600">{day.completedCount}/{day.totalMissions}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-slate-400">{lang === 'en-US' ? 'Based on approved tasks in your history.' : 'Calculado com base nas tarefas aprovadas do seu histórico.'}</p>
        </div>
        <div className="rounded-3xl border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-800"><Award className="h-5 w-5 text-amber-500" />{lang === 'en-US' ? 'Your achievements' : 'Suas conquistas'}</h3>
              <p className="mt-1 text-xs text-slate-500">{lang === 'en-US' ? 'Celebrate effort, one step at a time.' : 'Comemore cada passo que você conquista.'}</p>
            </div>
            <span className="rounded-xl bg-amber-100 px-2.5 py-1.5 text-xs font-black text-amber-800">{unlockedBadges.length}/{childBadges.length}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {childBadges.slice(0, 6).map((badge) => (
              <div key={badge.id} className={`min-w-0 rounded-2xl border p-2.5 text-center ${badge.unlocked ? 'border-amber-200 bg-white' : 'border-slate-200 bg-slate-50/80 opacity-75'}`} title={lang === 'en-US' ? badge.descriptionEn : badge.description}>
                <div className="text-2xl" aria-hidden="true">{badge.icon}</div>
                <div className="mt-1 line-clamp-2 text-[10px] font-extrabold leading-tight text-slate-700">{lang === 'en-US' ? badge.titleEn : badge.title}</div>
                {!badge.unlocked && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={lang === 'en-US' ? badge.titleEn : badge.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={badge.progress}><div className="h-full rounded-full bg-amber-400" style={{ width: `${badge.progress}%` }} /></div>}
                {badge.unlocked && <div className="mt-1 text-[9px] font-bold text-emerald-700">{lang === 'en-US' ? 'Unlocked!' : 'Conquistada!'}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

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
          <div className="grid grid-cols-1 gap-3 sm:gap-4">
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
              const artwork = getMissionArtwork(mission);

              return (
                <div
                  key={mission.id}
                  className={`relative grid grid-cols-1 items-stretch gap-4 rounded-3xl border p-4 sm:grid-cols-[96px_minmax(0,1fr)] sm:p-5 lg:grid-cols-[124px_minmax(0,1fr)_210px] lg:items-center transition-all duration-200 ${
                    isSpeaking
                      ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-50/40 shadow-md'
                      : isCompleted
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : isPending
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-white border-amber-100 shadow-sm hover:border-amber-300 hover:shadow-md'
                  }`}
                >
                  <div className={`flex h-24 w-full items-center justify-center overflow-hidden rounded-2xl sm:h-24 sm:w-24 lg:h-28 lg:w-28 ${artwork.background}`}>
                    {artwork.src ? (
                      <img src={artwork.src} alt="" aria-hidden="true" className="h-full w-full object-contain" loading="lazy" />
                    ) : (
                      <span aria-hidden="true" className="text-5xl">{artwork.emoji}</span>
                    )}
                  </div>
                  <div className="min-w-0">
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
                  <div className="mt-4 flex items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5 sm:col-start-2 lg:col-start-3 lg:row-start-1 lg:h-full lg:flex-col lg:items-stretch lg:justify-center lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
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

      {/* Acesso direto à Área dos Pais pelo rodapé */}
      <div className="mt-8 pt-4 pb-8 flex items-center justify-center">
        <button
          type="button"
          onClick={onRequestParentArea}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-amber-50 text-slate-600 hover:text-amber-800 border border-slate-200/80 font-bold text-xs transition active:scale-95 shadow-2xs"
        >
          <Lock className="h-3.5 w-3.5 text-amber-600" />
          <span>{t('guardianMode')}</span>
        </button>
      </div>

      {/* Modal da Loja e Guarda-Roupa da Lumi */}
      <LumiShopModal
        isOpen={isShopModalOpen}
        onClose={() => setIsShopModalOpen(false)}
        activeChild={activeChild}
        snapshot={snapshot}
        onRefresh={onRefresh}
      />
    </div>
  );
};
