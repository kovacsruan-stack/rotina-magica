import { Mission, Reward } from '../domain/types.ts';
import { getLocalizedMission, getLocalizedReward } from '../domain/localization.ts';

class SpeechManager {
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private activeId: string | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.initVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.initVoices();
      };
    }
  }

  private initVoices(): void {
    try {
      this.cachedVoices = window.speechSynthesis.getVoices() || [];
    } catch {
      this.cachedVoices = [];
    }
  }

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      'SpeechSynthesisUtterance' in window
    );
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  stop(): void {
    if (this.isSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Safe ignore
      }
    }
    this.currentUtterance = null;
    this.activeId = null;
  }

  /**
   * Procura a voz mais doce, suave e expressiva para simular a mascote Lumi (raposinha mágica).
   * Garante estritamente que a voz pertença ao idioma de destino para JAMAIS misturar idiomas.
   */
  private findFoxVoice(targetLang: 'pt-BR' | 'en-US'): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;

    let voices = this.cachedVoices;
    if (!voices || voices.length === 0) {
      try {
        voices = window.speechSynthesis.getVoices() || [];
        this.cachedVoices = voices;
      } catch {
        return null;
      }
    }

    if (voices.length === 0) return null;

    const normalizedTarget = targetLang.toLowerCase();
    const langPrefix = targetLang.split('-')[0].toLowerCase();

    // Match the exact locale first, then use another voice from the same language.
    const matchingVoices = voices.filter((voice) => {
      const voiceLang = (voice.lang || '').toLowerCase().replace('_', '-');
      return voiceLang === normalizedTarget ||
        voiceLang.startsWith(`${langPrefix}-`) ||
        voiceLang === langPrefix;
    });
    if (matchingVoices.length === 0) return null;

    const exactLocaleVoices = matchingVoices.filter(
      (voice) => (voice.lang || '').toLowerCase().replace('_', '-') === normalizedTarget
    );
    const candidates = exactLocaleVoices.length > 0 ? exactLocaleVoices : matchingVoices;

    // Prefer installed natural/online voices where available; the browser's voice catalog varies by device.
    const preferredNames = targetLang === 'pt-BR'
      ? [
          'francisca online (natural)',
          'francisca',
          'google português do brasil',
          'google português',
          'luciana',
          'yara',
          'leticia',
          'maria',
          'helena',
          'raquel',
          'online (natural)',
          'natural',
          'microsoft',
          'female'
        ]
      : [
          'aria online (natural)',
          'jenny online (natural)',
          'samantha',
          'google us english',
          'victoria',
          'karen',
          'zira',
          'online (natural)',
          'natural',
          'microsoft',
          'female'
        ];

    for (const name of preferredNames) {
      const found = candidates.find((voice) => (voice.name || '').toLowerCase().includes(name));
      if (found) return found;
    }

    return candidates.find((voice) => !voice.localService) || candidates[0];
  }

  /**
   * Fala a missão com a voz da raposinha Lumi
   */
  speakMission(
    mission: Mission,
    lang: 'pt-BR' | 'en-US' = 'pt-BR',
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): boolean {
    if (!this.isSupported()) {
      onError?.();
      return false;
    }

    // Toggle: se já estiver tocando esta mesma missão, pausa
    if (this.activeId === mission.id) {
      this.stop();
      onEnd?.();
      return false;
    }

    this.stop();

    // Obtém o texto 100% localizado no idioma ativo para NUNCA misturar línguas
    const localized = getLocalizedMission(mission, lang);
    const starsLabel =
      lang === 'en-US'
        ? mission.starsReward === 1
          ? '1 magical star'
          : `${mission.starsReward} magical stars`
        : mission.starsReward === 1
        ? '1 estrela mágica'
        : `${mission.starsReward} estrelas mágicas`;

    const speechText =
      lang === 'en-US'
        ? `Hi, I'm Lumi, your little fox friend. Let's do this mission together: ${localized.title}. ${
            localized.description ? localized.description.trim().replace(/[.!?]+$/, '') + '. ' : ''
          }You can earn ${starsLabel}. Let's get started!`
        : `Oi, eu sou a Lumi, sua raposinha amiga. Vamos fazer esta missão juntos: ${localized.title}. ${
            localized.description ? localized.description.trim().replace(/[.!?]+$/, '') + '. ' : ''
          }Você pode ganhar ${starsLabel}. Vamos começar!`;

    return this.executeSpeech(mission.id, speechText, lang, onStart, onEnd, onError);
  }

  /**
   * Mascote Lumi anuncia a próxima tarefa pendente do dia
   */
  speakNextMission(
    mission: Mission,
    childName: string,
    lang: 'pt-BR' | 'en-US' = 'pt-BR',
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): boolean {
    if (!this.isSupported()) {
      onError?.();
      return false;
    }

    const actionId = `lumi-next-${mission.id}`;
    if (this.activeId === actionId) {
      this.stop();
      onEnd?.();
      return false;
    }

    this.stop();

    const localized = getLocalizedMission(mission, lang);
    const starsLabel =
      lang === 'en-US'
        ? mission.starsReward === 1
          ? '1 star'
          : `${mission.starsReward} stars`
        : mission.starsReward === 1
        ? '1 estrela'
        : `${mission.starsReward} estrelas`;

    const speechText =
      lang === 'en-US'
        ? `Hey ${childName}! Lumi here! Your next mission today is: ${localized.title}! ${
            localized.description ? localized.description + '. ' : ''
          }You will earn ${starsLabel}! Ready to do magic?`
        : `Oi ${childName}! A Lumi tem uma missão mágica para você agora: ${localized.title}! ${
            localized.description ? localized.description + '. ' : ''
          }Vamos conquistar mais ${starsLabel}? Você é incrível!`;

    return this.executeSpeech(actionId, speechText, lang, onStart, onEnd, onError);
  }

  /**
   * Fala a recompensa selecionada na loja com a voz da Lumi
   */
  speakReward(
    reward: Reward,
    lang: 'pt-BR' | 'en-US' = 'pt-BR',
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): boolean {
    if (!this.isSupported()) {
      onError?.();
      return false;
    }

    const actionId = `reward-${reward.id}`;
    if (this.activeId === actionId) {
      this.stop();
      onEnd?.();
      return false;
    }

    this.stop();

    const localized = getLocalizedReward(reward, lang);
    const starsLabel =
      lang === 'en-US'
        ? reward.costStars === 1
          ? '1 star'
          : `${reward.costStars} stars`
        : reward.costStars === 1
        ? '1 estrela'
        : `${reward.costStars} estrelas`;

    const speechText =
      lang === 'en-US'
        ? `Yay! Lumi loves this reward: ${localized.title}! ${
            localized.description ? localized.description + '. ' : ''
          }It costs ${starsLabel}. Keep completing your daily missions to unlock it with your family!`
        : `Oba! A Lumi adorou essa recompensa: ${localized.title}! ${
            localized.description ? localized.description + '. ' : ''
          }Ela custa ${starsLabel}. Continue cumprindo suas missões diárias para resgatar com sua família!`;

    return this.executeSpeech(actionId, speechText, lang, onStart, onEnd, onError);
  }

  /**
   * Comemoração ou encorajamento da Lumi
   */
  speakCheer(
    childName: string,
    message: string,
    lang: 'pt-BR' | 'en-US' = 'pt-BR',
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): boolean {
    if (!this.isSupported()) {
      onError?.();
      return false;
    }

    const actionId = `cheer-${Date.now()}`;
    this.stop();
    return this.executeSpeech(actionId, message, lang, onStart, onEnd, onError);
  }

  private executeSpeech(
    id: string,
    text: string,
    lang: 'pt-BR' | 'en-US',
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): boolean {
    try {
      const utterance = new SpeechSynthesisUtterance(text);

      utterance.lang = lang;
      // A little warmth without an exaggerated pitch/rate, which often sounds metallic on system voices.
      utterance.pitch = 1.18;
      utterance.rate = 0.94;
      utterance.volume = 1.0;

      const voice = this.findFoxVoice(lang);
      if (voice) {
        utterance.voice = voice;
      }

      utterance.onstart = () => {
        this.activeId = id;
        this.currentUtterance = utterance;
        onStart?.();
      };

      utterance.onend = () => {
        this.activeId = null;
        this.currentUtterance = null;
        onEnd?.();
      };

      utterance.onerror = () => {
        this.activeId = null;
        this.currentUtterance = null;
        onError?.();
      };

      window.speechSynthesis.speak(utterance);
      return true;
    } catch {
      this.stop();
      onError?.();
      return false;
    }
  }
}

export const speechManager = new SpeechManager();
