import type { Mission, Reward } from '../domain/types.ts';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { getLocalizedMission, getLocalizedReward } from '../domain/localization.ts';

export type SpeechEngine = 'kokoro' | 'native' | null;
export type PlaybackState = 'idle' | 'loading' | 'playing' | 'completed' | 'error';

export interface SpeechDiagnosticInfo {
  engine: SpeechEngine;
  state: PlaybackState;
  statusText: string;
  activeId: string | null;
  lang: 'pt-BR' | 'en-US';
  audioSizeBytes?: number;
  latencyMs?: number;
  fallbackReason?: string;
  timestamp: number;
}

export type DiagnosticListener = (info: SpeechDiagnosticInfo) => void;

export class SpeechManager {
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private activeId: string | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private currentBufferSource: AudioBufferSourceNode | null = null;
  private audioContext: AudioContext | null = null;
  private currentAbortController: AbortController | null = null;
  private activeEngine: SpeechEngine = null;
  private playbackState: PlaybackState = 'idle';
  private requestGeneration = 0;
  private listeners = new Set<DiagnosticListener>();
  private audioMemoryCache = new Map<string, ArrayBuffer>();

  private lastDiagnostic: SpeechDiagnosticInfo = {
    engine: null,
    state: 'idle',
    statusText: 'Aguardando reprodução',
    activeId: null,
    lang: 'pt-BR',
    timestamp: Date.now()
  };

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.initVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.initVoices();
      };
    }

    if (typeof window !== 'undefined') {
      (window as unknown as { speechManager: SpeechManager }).speechManager = this;
    }
  }

  private initVoices(): void {
    try {
      this.cachedVoices = window.speechSynthesis.getVoices() || [];
    } catch {
      this.cachedVoices = [];
    }
  }

  /**
   * Registra um listener para atualizações em tempo real do mecanismo e estado de fala.
   */
  onDiagnosticChange(listener: DiagnosticListener): () => void {
    this.listeners.add(listener);
    listener(this.lastDiagnostic);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getDiagnosticInfo(): SpeechDiagnosticInfo {
    return { ...this.lastDiagnostic };
  }

  getPlaybackState(): PlaybackState {
    return this.playbackState;
  }

  private updateDiagnostic(partial: Partial<SpeechDiagnosticInfo>): void {
    if (partial.engine !== undefined) this.activeEngine = partial.engine;
    if (partial.state !== undefined) this.playbackState = partial.state;

    this.lastDiagnostic = {
      ...this.lastDiagnostic,
      ...partial,
      timestamp: Date.now()
    };

    for (const listener of this.listeners) {
      try {
        listener(this.lastDiagnostic);
      } catch {
        /* Safe ignore */
      }
    }
  }

  /**
   * Desbloqueia o subsistema de áudio no navegador de forma síncrona dentro do evento de clique.
   * Executa warm-up com buffer de 1 amostra para contornar restrições do Safari/iOS.
   */
  private unlockAudio(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.audioContext || this.audioContext.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.audioContext = new AudioCtx();
        }
      }
      if (this.audioContext) {
        if (this.audioContext.state === 'suspended') {
          void this.audioContext.resume().catch(() => {});
        }
        // Warm-up seguro para Safari/WebKit
        try {
          const silentBuffer = this.audioContext.createBuffer(1, 1, 22050);
          const warmSource = this.audioContext.createBufferSource();
          warmSource.buffer = silentBuffer;
          warmSource.connect(this.audioContext.destination);
          warmSource.start(0);
        } catch {
          /* Safe ignore */
        }
      }
      return this.audioContext;
    } catch {
      return null;
    }
  }

  private async decodeAudio(ctx: AudioContext, buffer: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise<AudioBuffer>((resolve, reject) => {
      try {
        const res = ctx.decodeAudioData(buffer, resolve, reject);
        if (res && typeof res.then === 'function') {
          res.then(resolve).catch(reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      (typeof Audio !== 'undefined' ||
        typeof AudioContext !== 'undefined' ||
        ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window))
    );
  }

  getActiveId(): string | null {
    return this.activeId;
  }

  getActiveEngine(): SpeechEngine {
    return this.activeEngine;
  }

  stop(): void {
    this.requestGeneration += 1;
    if (this.currentAbortController) {
      try {
        this.currentAbortController.abort();
      } catch {
        /* Safe ignore */
      }
      this.currentAbortController = null;
    }

    if (this.currentBufferSource) {
      try {
        this.currentBufferSource.stop();
        this.currentBufferSource.disconnect();
      } catch {
        /* Safe ignore */
      }
      this.currentBufferSource = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* Safe ignore */
      }
    }

    if (Capacitor.isNativePlatform()) {
      void TextToSpeech.stop().catch(() => { /* Safe ignore */ });
    }

    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
      } catch {
        /* Safe ignore */
      }
      this.currentAudio.removeAttribute('src');
      this.currentAudio.load();
      this.currentAudio = null;
    }

    if (this.currentAudioUrl && typeof window !== 'undefined') {
      try {
        URL.revokeObjectURL(this.currentAudioUrl);
      } catch {
        /* Safe ignore */
      }
      this.currentAudioUrl = null;
    }

    this.currentUtterance = null;
    this.activeId = null;
    this.activeEngine = null;
    this.playbackState = 'idle';

    this.updateDiagnostic({
      engine: null,
      state: 'idle',
      statusText: 'Reprodução interrompida',
      activeId: null
    });
  }

  /**
   * Procura a voz mais doce, suave e expressiva para simular a mascote Lumi (Web Speech fallback).
   */
  findFoxVoice(targetLang: 'pt-BR' | 'en-US'): SpeechSynthesisVoice | null {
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

    const langPrefix = targetLang.split('-')[0].toLowerCase();
    const langVoices = voices.filter((v) => {
      const vLang = (v.lang || '').toLowerCase().replace('_', '-');
      return vLang.startsWith(langPrefix) || vLang.includes(langPrefix);
    });

    if (langVoices.length === 0) {
      return voices[0] || null;
    }

    const preferredNames =
      targetLang === 'pt-BR'
        ? [
            'thalita',
            'francisca',
            'leticia',
            'google português',
            'luciana',
            'yara',
            'maria',
            'helena',
            'brenda',
            'camila',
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

    if (this.activeId === mission.id) {
      this.stop();
      onEnd?.();
      return false;
    }

    this.stop();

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

  /**
   * Executa a síntese com prioridade absoluta para o Kokoro TTS neural e fallback transparente e diagnosticável.
   */
  private executeSpeech(
    id: string,
    text: string,
    lang: 'pt-BR' | 'en-US',
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): boolean {
    if (!this.isSupported()) {
      onError?.();
      return false;
    }

    // 1. Desbloqueia o áudio de forma síncrona dentro do evento de clique do usuário
    // Android APK: use o TTS do sistema como caminho principal. O Kokoro remoto est?
    // indispon?vel no Render e a tentativa de rede s? atrasa a fala. Na vers?o web,
    // mantemos Kokoro como principal e usamos a voz do navegador como fallback.
    if (Capacitor.isNativePlatform()) {
      this.requestGeneration++;
      this.currentAbortController?.abort();
      this.currentAbortController = null;
      try { this.currentBufferSource?.stop(); } catch { /* ?udio j? encerrado */ }
      this.currentBufferSource = null;
      this.currentUtterance = null;
      this.activeId = id;
      this.executeNativeFallback(id, text, lang, 'TTS nativo do Android como voz principal', onStart, onEnd, onError);
      return true;
    }

    const audioCtx = this.unlockAudio();
    const generation = ++this.requestGeneration;
    this.activeId = id;

    const abortController = new AbortController();
    this.currentAbortController = abortController;

    const cacheKey = `${lang}::${text.trim()}`;
    const startTime = Date.now();

    // Estado inicial: carregando/sintetizando (o Kokoro só é marcado como ativo quando o áudio realmente tocar)
    this.updateDiagnostic({
      engine: null,
      state: 'loading',
      statusText: 'Kokoro TTS — preparando voz neural...',
      activeId: id,
      lang,
      fallbackReason: undefined
    });

    console.log(`[Lumi Speech] Solicitando síntese neural (/api/tts/synthesize)...`, {
      lang,
      caracteres: text.length
    });

    void (async () => {
      try {
        let arrayBuffer: ArrayBuffer;
        let fromClientCache = false;

        // Verifica cache de memória local
        if (this.audioMemoryCache.has(cacheKey)) {
          arrayBuffer = this.audioMemoryCache.get(cacheKey)!;
          fromClientCache = true;
          console.log(
            `[Lumi Speech] Áudio recuperado do cache do cliente em ${Date.now() - startTime}ms (${arrayBuffer.byteLength} bytes)`
          );
        } else {
          const response = await fetch('/api/tts/synthesize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, lang }),
            signal: abortController.signal
          });

          if (generation !== this.requestGeneration) return;

          if (!response.ok) {
            throw new Error(`Serviço Kokoro TTS indisponível (HTTP ${response.status})`);
          }

          const contentType = response.headers.get('content-type') || '';
          if (!contentType.includes('audio')) {
            throw new Error(`Formato de áudio inválido retornado pelo Kokoro (${contentType})`);
          }

          arrayBuffer = await response.arrayBuffer();
          if (generation !== this.requestGeneration) return;

          if (!arrayBuffer.byteLength) {
            throw new Error('Buffer de áudio vazio retornado pelo servidor');
          }

          // Armazena no cache local do cliente (máximo 50 itens)
          if (this.audioMemoryCache.size >= 50) {
            const firstKey = this.audioMemoryCache.keys().next().value;
            if (firstKey) this.audioMemoryCache.delete(firstKey);
          }
          this.audioMemoryCache.set(cacheKey, arrayBuffer);
        }

        const latencyMs = Date.now() - startTime;
        console.log(`[Lumi Speech] Resposta de áudio pronta para reprodução:`, {
          tamanhoBytes: arrayBuffer.byteLength,
          latenciaMs: latencyMs,
          origemCache: fromClientCache ? 'Cliente (RAM)' : 'Backend'
        });

        // 2. Reproduz prioritariamente via Web Audio API (imune a bloqueios de autoplay após fetch)
        if (audioCtx) {
          try {
            if (audioCtx.state === 'suspended') {
              await audioCtx.resume();
            }
            if (generation !== this.requestGeneration) return;

            const audioDataCopy = arrayBuffer.slice(0);
            const decodedBuffer = await this.decodeAudio(audioCtx, audioDataCopy);
            if (generation !== this.requestGeneration) return;

            if (audioCtx.state !== 'running') {
              throw new Error(`AudioContext não está ativo (estado: ${audioCtx.state})`);
            }

            const source = audioCtx.createBufferSource();
            source.buffer = decodedBuffer;
            source.connect(audioCtx.destination);
            this.currentBufferSource = source;

            source.onended = () => {
              if (generation !== this.requestGeneration) return;
              this.currentBufferSource = null;
              this.activeId = null;
              this.activeEngine = null;
              this.playbackState = 'completed';
              this.updateDiagnostic({
                engine: null,
                state: 'completed',
                statusText: 'Reprodução concluída',
                activeId: null
              });
              onEnd?.();
            };

            // Inicia o áudio confirmado — SOMENTE AGORA Kokoro é declarado ativo
            source.start(0);
            this.activeEngine = 'kokoro';
            this.playbackState = 'playing';

            this.updateDiagnostic({
              engine: 'kokoro',
              state: 'playing',
              statusText: 'Kokoro TTS — voz neural',
              activeId: id,
              lang,
              audioSizeBytes: arrayBuffer.byteLength,
              latencyMs
            });

            console.log(
              `[Lumi Speech] ▶ Início efetivo da reprodução: Kokoro TTS — voz neural (${lang === 'pt-BR' ? 'pf_dora' : 'af_heart'})`
            );
            onStart?.();
            return;
          } catch (decodeErr: unknown) {
            console.warn(
              '[Lumi Speech] Falha ao reproduzir via Web Audio API, tentando HTMLAudioElement:',
              decodeErr
            );
          }
        }

        // 3. Fallback secundário para HTMLAudioElement se Web Audio decode falhar
        const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
        const url = URL.createObjectURL(blob);
        this.currentAudioUrl = url;
        const audio = new Audio(url);
        this.currentAudio = audio;

        audio.onplay = () => {
          if (generation === this.requestGeneration) {
            this.activeEngine = 'kokoro';
            this.playbackState = 'playing';
            this.updateDiagnostic({
              engine: 'kokoro',
              state: 'playing',
              statusText: 'Kokoro TTS — voz neural',
              activeId: id,
              lang,
              audioSizeBytes: arrayBuffer.byteLength,
              latencyMs
            });
            console.log(
              `[Lumi Speech] ▶ Início efetivo da reprodução: Kokoro TTS — voz neural (HTMLAudioElement)`
            );
            onStart?.();
          }
        };

        audio.onended = () => {
          if (this.currentAudioUrl === url) {
            try {
              URL.revokeObjectURL(url);
            } catch {
              /* Safe ignore */
            }
            this.currentAudioUrl = null;
          }
          if (generation !== this.requestGeneration) return;
          this.currentAudio = null;
          this.activeId = null;
          this.activeEngine = null;
          this.playbackState = 'completed';
          this.updateDiagnostic({
            engine: null,
            state: 'completed',
            statusText: 'Reprodução concluída',
            activeId: null
          });
          onEnd?.();
        };

        audio.onerror = () => {
          if (this.currentAudioUrl === url) {
            try {
              URL.revokeObjectURL(url);
            } catch {
              /* Safe ignore */
            }
            this.currentAudioUrl = null;
          }
          if (generation !== this.requestGeneration) return;
          this.currentAudio = null;
          this.executeNativeFallback(
            id,
            text,
            lang,
            'Erro de decodificação na tag de áudio HTML5',
            onStart,
            onEnd,
            onError
          );
        };

        await audio.play();
      } catch (err: unknown) {
        if (generation !== this.requestGeneration) return;

        // Se o usuário cancelou voluntariamente (interrupção/stop), não aciona fallback nativo
        if (err instanceof DOMException && err.name === 'AbortError') {
          console.log('[Lumi Speech] Fala interrompida pelo usuário.');
          return;
        }

        const reason = err instanceof Error ? err.message : String(err);
        console.warn(`[Lumi Speech] ⚠️ Falha na síntese neural Kokoro (${reason}). Acionando fallback nativo...`);
        this.executeNativeFallback(id, text, lang, reason, onStart, onEnd, onError);
      }
    })();

    return true;
  }

  /**
   * Executa a síntese nativa Web Speech API como alternativa, com diagnóstico e telemetria claros.
   */
  private executeNativeFallback(
    id: string,
    text: string,
    lang: 'pt-BR' | 'en-US',
    reason: string,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): void {
    // Android WebView nem sempre exp?e window.speechSynthesis. Use o mecanismo
    // TTS do pr?prio Android antes de tentar a API do navegador.
    if (Capacitor.isNativePlatform()) {
      this.activeId = id;
      this.activeEngine = 'native';
      this.playbackState = 'playing';
      this.updateDiagnostic({
        engine: 'native',
        state: 'playing',
        statusText: 'Voz do dispositivo ? Lumi',
        activeId: id,
        lang,
        fallbackReason: reason
      });
      onStart?.();
      void TextToSpeech.speak({ text, lang, pitch: 1.25, rate: 0.95, volume: 1.0, queueStrategy: 0 })
        .then(() => {
          if (this.activeId !== id) return;
          this.activeId = null;
          this.activeEngine = null;
          this.playbackState = 'completed';
          this.updateDiagnostic({ engine: null, state: 'completed', statusText: 'Reprodu??o conclu?da', activeId: null });
          onEnd?.();
        })
        .catch((error: unknown) => {
          if (this.activeId !== id) return;
          const nativeReason = `${reason}; Android TTS: ${error instanceof Error ? error.message : String(error)}`;
          console.warn('[Lumi Speech] Android TTS indispon?vel; tentando Web Speech API.', nativeReason);
          this.activeId = null;
          this.activeEngine = null;
          this.playbackState = 'error';
          this.executeWebSpeechFallback(id, text, lang, nativeReason, onStart, onEnd, onError);
        });
      return;
    }
    this.executeWebSpeechFallback(id, text, lang, reason, onStart, onEnd, onError);
  }

  private executeWebSpeechFallback(

    id: string,
    text: string,
    lang: 'pt-BR' | 'en-US',
    reason: string,
    onStart?: () => void,
    onEnd?: () => void,
    onError?: () => void
  ): void {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      this.activeId = null;
      this.activeEngine = null;
      this.playbackState = 'error';
      this.updateDiagnostic({
        engine: null,
        state: 'error',
        statusText: 'Erro de áudio — consultar diagnóstico',
        activeId: id,
        lang,
        fallbackReason: reason
      });
      console.error(`[Lumi Speech] ❌ Nenhum mecanismo de áudio disponível no navegador.`);
      onError?.();
      return;
    }

    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.pitch = 1.35;
      utterance.rate = 1.02;
      utterance.volume = 1;

      const voice = this.findFoxVoice(lang);
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        this.activeId = id;
        this.activeEngine = 'native';
        this.playbackState = 'playing';
        this.currentUtterance = utterance;

        this.updateDiagnostic({
          engine: 'native',
          state: 'playing',
          statusText: 'Web Speech API — voz alternativa',
          activeId: id,
          lang,
          fallbackReason: reason
        });

        console.log(
          `[Lumi Speech] ▶ Início efetivo da reprodução: Web Speech API — voz alternativa (Motivo: ${reason})`
        );
        onStart?.();
      };

      utterance.onend = () => {
        this.activeId = null;
        this.activeEngine = null;
        this.playbackState = 'completed';
        this.currentUtterance = null;
        this.updateDiagnostic({
          engine: null,
          state: 'completed',
          statusText: 'Reprodução concluída',
          activeId: null
        });
        onEnd?.();
      };

      utterance.onerror = (e) => {
        this.activeId = null;
        this.activeEngine = null;
        this.playbackState = 'error';
        this.currentUtterance = null;
        this.updateDiagnostic({
          engine: null,
          state: 'error',
          statusText: 'Erro de áudio — consultar diagnóstico',
          activeId: id,
          lang,
          fallbackReason: `Erro WebSpeech: ${e.error}`
        });
        console.error(`[Lumi Speech] ❌ Erro durante fala nativa:`, e.error);
        onError?.();
      };

      window.speechSynthesis.speak(utterance);
    } catch (nativeErr: unknown) {
      this.stop();
      this.activeEngine = null;
      this.playbackState = 'error';
      this.updateDiagnostic({
        engine: null,
        state: 'error',
        statusText: 'Erro de áudio — consultar diagnóstico',
        activeId: id,
        lang,
        fallbackReason: String(nativeErr)
      });
      console.error(`[Lumi Speech] ❌ Exceção ao invocar Web Speech API:`, nativeErr);
      onError?.();
    }
  }
}

export const speechManager = new SpeechManager();