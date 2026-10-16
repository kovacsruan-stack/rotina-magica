import { Mission } from '../domain/types.ts';
import { buildMissionSpeechText } from '../domain/rules.ts';

class SpeechManager {
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private activeMissionId: string | null = null;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  getActiveMissionId(): string | null {
    return this.activeMissionId;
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
    this.activeMissionId = null;
  }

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

    // Se já estiver tocando esta mesma missão, para (toggle)
    if (this.activeMissionId === mission.id) {
      this.stop();
      onEnd?.();
      return false;
    }

    // Cancela áudio anterior
    this.stop();

    const textToSpeak = buildMissionSpeechText(mission, lang);
    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    utterance.lang = lang;
    utterance.rate = 0.92; // Um pouco mais calmo para boa compreensão infantil
    utterance.pitch = 1.05; // Levemente mais alegre e acolhedor

    // Tenta encontrar uma voz de boa qualidade no idioma
    const voices = window.speechSynthesis.getVoices();
    const matchingVoice = voices.find(
      (v) => v.lang.startsWith(lang.split('-')[0]) && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Luciana') || v.name.includes('Felipe'))
    ) || voices.find((v) => v.lang.startsWith(lang.split('-')[0]));

    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    utterance.onstart = () => {
      this.activeMissionId = mission.id;
      this.currentUtterance = utterance;
      onStart?.();
    };

    utterance.onend = () => {
      this.activeMissionId = null;
      this.currentUtterance = null;
      onEnd?.();
    };

    utterance.onerror = () => {
      this.activeMissionId = null;
      this.currentUtterance = null;
      onError?.();
    };

    try {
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
