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

    const langPrefix = targetLang.split('-')[0].toLowerCase(); // 'pt' ou 'en'

    // Filtra estritamente vozes do idioma solicitado para não misturar pronúncias
    const langVoices = voices.filter((v) => {
      const vLang = (v.lang || '').toLowerCase().replace('_', '-');
      return vLang.startsWith(langPrefix) || vLang.includes(langPrefix);
    });

    if (langVoices.length === 0) {
      // Fallback seguro: se não encontrar voz específica do idioma, usa a voz padrão do sistema
      return voices[0] || null;
    }

    // Prioriza vozes femininas/naturais/expressivas que soam jovens, suaves e alegres
    const preferredNames =
      targetLang === 'pt-BR'
        ? [
            'google português',
            'luciana',
            'francisca',
            'leticia',
            'yara',
            'maria',
            'helena',
            'raquel',
            'natural',
            'brasil',
            'brazil'
          ]
        : [
            'google us english',
            'samantha',
            'victoria',
            'karen',
            'zira',
            'natural',
            'female',
            'en-us'
          ];

    for (const name of preferredNames) {
      const found = langVoices.find((v) => (v.name || '').toLowerCase().includes(name));
      if (found) return found;
    }

    return langVoices[0];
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
        ? `Hi! It's Lumi the little fox! Let's conquer this mission: ${localized.title}! ${
            localized.description ? localized.description + '. ' : ''
          }This mission earns you ${starsLabel}! Let's do it!`
        : `Oi! Aqui é a raposinha Lumi! Vamos fazer essa missão: ${localized.title}! ${
            localized.description ? localized.description + '. ' : ''
          }Essa missão vale ${starsLabel}! Vamos lá, você consegue!`;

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
      // Parâmetros da raposinha Lumi: tom agudo e dócil (pitch 1.40), ritmo alegre e natural (rate 1.03)
      utterance.pitch = 1.4;
      utterance.rate = 1.03;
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
