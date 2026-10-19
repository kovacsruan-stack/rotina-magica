import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechManager } from './speech.ts';
import type { SpeechDiagnosticInfo } from './speech.ts';
import type { Mission, Reward } from '../domain/types.ts';

// Helper mock types
interface MockVoice {
  name: string;
  lang: string;
  default: boolean;
  localService: boolean;
  voiceURI: string;
}

class MockAudioBufferSource {
  buffer: unknown = null;
  started = false;
  stopped = false;
  connected = false;
  onended: (() => void) | null = null;

  connect(_dest: unknown): void {
    this.connected = true;
  }
  start(_time = 0): void {
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
  }
  disconnect(): void {
    this.connected = false;
  }
}

class MockAudioContext {
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  destination = {};
  lastCreatedSource: MockAudioBufferSource | null = null;
  shouldFailDecode = false;

  async resume(): Promise<void> {
    this.state = 'running';
  }

  createBuffer(channels: number, length: number, sampleRate: number) {
    return { channels, length, sampleRate };
  }

  createBufferSource(): MockAudioBufferSource {
    const src = new MockAudioBufferSource();
    this.lastCreatedSource = src;
    return src;
  }

  decodeAudioData(
    _buffer: ArrayBuffer,
    success?: (buf: unknown) => void,
    error?: (err: Error) => void
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (this.shouldFailDecode) {
        const err = new Error('Falha simulada na decodificação de áudio');
        if (error) error(err);
        reject(err);
      } else {
        const mockAudioBuffer = { duration: 2.5, length: 44100 };
        if (success) success(mockAudioBuffer);
        resolve(mockAudioBuffer);
      }
    });
  }
}

class MockUtterance {
  text: string;
  lang = 'pt-BR';
  pitch = 1;
  rate = 1;
  volume = 1;
  voice: MockVoice | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

class MockAudioElement {
  src = '';
  onplay: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  paused = true;

  play(): Promise<void> {
    this.paused = false;
    setTimeout(() => {
      this.onplay?.();
    }, 5);
    return Promise.resolve();
  }

  pause(): void {
    this.paused = true;
  }

  load(): void {}
  removeAttribute(_name: string): void {}
}

interface TestEnv {
  audioCtx: MockAudioContext;
  voices: MockVoice[];
  spokenUtterances: MockUtterance[];
  cleanup: () => void;
}

function setupTestEnvironment(): TestEnv {
  const origWindow = (globalThis as unknown as { window?: unknown }).window;
  const origFetch = globalThis.fetch;
  const origCreateObjectURL = URL.createObjectURL;
  const origRevokeObjectURL = URL.revokeObjectURL;

  const audioCtx = new MockAudioContext();
  const voices: MockVoice[] = [
    { name: 'Google Português do Brasil', lang: 'pt-BR', default: true, localService: true, voiceURI: 'pt1' },
    { name: 'Luciana', lang: 'pt-BR', default: false, localService: true, voiceURI: 'pt2' },
    { name: 'Google US English', lang: 'en-US', default: false, localService: true, voiceURI: 'en1' },
    { name: 'Samantha', lang: 'en-US', default: false, localService: true, voiceURI: 'en2' }
  ];
  const spokenUtterances: MockUtterance[] = [];

  const mockSynthesis = {
    getVoices: () => voices,
    onvoiceschanged: null,
    speak: (u: MockUtterance) => {
      spokenUtterances.push(u);
      setTimeout(() => {
        u.onstart?.();
      }, 5);
    },
    cancel: () => {}
  };

  const mockWindow = {
    AudioContext: function () {
      return audioCtx;
    },
    speechSynthesis: mockSynthesis,
    SpeechSynthesisUtterance: MockUtterance,
    Audio: MockAudioElement
  };

  (globalThis as unknown as { window: unknown }).window = mockWindow;
  (globalThis as unknown as { Audio: unknown }).Audio = MockAudioElement;
  (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = MockUtterance;

  URL.createObjectURL = () => 'blob:mock-audio-url';
  URL.revokeObjectURL = () => {};

  return {
    audioCtx,
    voices,
    spokenUtterances,
    cleanup: () => {
      if (origWindow === undefined) {
        delete (globalThis as unknown as { window?: unknown }).window;
      } else {
        (globalThis as unknown as { window: unknown }).window = origWindow;
      }
      globalThis.fetch = origFetch;
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  };
}

const sampleMission: Mission = {
  id: 'm-escovar',
  familyId: 'fam-1',
  childId: 'all',
  title: 'Escovar os dentes',
  description: 'Deixar o sorriso brilhando como uma estrela mágica!',
  category: 'Higiene',
  icon: 'Sparkles',
  starsReward: 2,
  daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
  frequency: 'daily',
  requiresApproval: false,
  status: 'active',
  createdAt: new Date().toISOString()
};

const sampleReward: Reward = {
  id: 'r-parque',
  familyId: 'fam-1',
  authorizedChildId: 'all',
  title: 'Passeio no Parque',
  description: 'Um dia divertido ao ar livre',
  icon: 'TreePine',
  costStars: 10,
  available: true,
  redemptionsCount: 0,
  createdAt: new Date().toISOString()
};

test('SpeechManager: isSupported returns true when window and audio APIs exist', () => {
  const env = setupTestEnvironment();
  try {
    const sm = new SpeechManager();
    assert.equal(sm.isSupported(), true);
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: findFoxVoice selects best matching voice for pt-BR and en-US', () => {
  const env = setupTestEnvironment();
  try {
    const sm = new SpeechManager();
    const ptVoice = sm.findFoxVoice('pt-BR');
    assert.ok(ptVoice);
    assert.equal(ptVoice?.lang, 'pt-BR');
    assert.match(ptVoice!.name, /português|luciana/i);

    const enVoice = sm.findFoxVoice('en-US');
    assert.ok(enVoice);
    assert.equal(enVoice?.lang, 'en-US');
    assert.match(enVoice!.name, /english|samantha/i);
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: successful Kokoro TTS playback via Web Audio API', async () => {
  const env = setupTestEnvironment();
  try {
    // Cria buffer WAV fictício válido com mais de 44 bytes de cabeçalho
    const mockWavBytes = new Uint8Array(200);
    for (let i = 0; i < mockWavBytes.length; i++) mockWavBytes[i] = i % 256;

    globalThis.fetch = async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/tts/synthesize')) {
        return new Response(mockWavBytes.buffer, {
          status: 200,
          headers: { 'Content-Type': 'audio/wav', 'X-Audio-Cache': 'MISS' }
        });
      }
      return new Response('Not found', { status: 404 });
    };

    const sm = new SpeechManager();
    const diagnostics: SpeechDiagnosticInfo[] = [];
    sm.onDiagnosticChange((info) => diagnostics.push({ ...info }));

    let startedCalled = false;
    let endCalled = false;

    const started = sm.speakMission(
      sampleMission,
      'pt-BR',
      () => {
        startedCalled = true;
      },
      () => {
        endCalled = true;
      }
    );

    assert.equal(started, true);
    assert.equal(sm.getActiveId(), 'm-escovar');

    // Aguarda processamento assíncrono do fetch e decode
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Web Audio source deve ter sido iniciado
    assert.equal(startedCalled, true);
    assert.equal(sm.getActiveEngine(), 'kokoro');
    assert.equal(sm.getPlaybackState(), 'playing');

    const diag = sm.getDiagnosticInfo();
    assert.equal(diag.engine, 'kokoro');
    assert.equal(diag.state, 'playing');
    assert.equal(diag.audioSizeBytes, 200);
    assert.match(diag.statusText, /voz neural/i);

    // Simula término do áudio (onended do buffer source)
    assert.ok(env.audioCtx.lastCreatedSource);
    env.audioCtx.lastCreatedSource?.onended?.();

    assert.equal(endCalled, true);
    assert.equal(sm.getActiveId(), null);
    assert.equal(sm.getActiveEngine(), null);
    assert.equal(sm.getPlaybackState(), 'completed');
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: transparent native fallback on Kokoro HTTP 503 error', async () => {
  const env = setupTestEnvironment();
  try {
    globalThis.fetch = async () => {
      return new Response(JSON.stringify({ error: 'Kokoro down' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      });
    };

    const sm = new SpeechManager();
    const diagnostics: SpeechDiagnosticInfo[] = [];
    sm.onDiagnosticChange((info) => diagnostics.push({ ...info }));

    let startedCalled = false;
    sm.speakReward(sampleReward, 'pt-BR', () => {
      startedCalled = true;
    });

    // Aguarda o fetch falhar e o fallback nativo disparar
    await new Promise((resolve) => setTimeout(resolve, 60));

    assert.equal(startedCalled, true);
    assert.equal(sm.getActiveEngine(), 'native');
    assert.equal(sm.getPlaybackState(), 'playing');

    const diag = sm.getDiagnosticInfo();
    assert.equal(diag.engine, 'native');
    assert.equal(diag.state, 'playing');
    assert.match(diag.fallbackReason || '', /503/);
    assert.match(diag.statusText, /voz alternativa/i);

    // Utterance deve ter sido falado com texto em português
    assert.equal(env.spokenUtterances.length, 1);
    assert.match(env.spokenUtterances[0].text, /Passeio no Parque/);
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: empty buffer triggers native fallback with clear reason', async () => {
  const env = setupTestEnvironment();
  try {
    globalThis.fetch = async () => {
      // Retorna 200 OK mas com buffer vazio
      return new Response(new ArrayBuffer(0), {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' }
      });
    };

    const sm = new SpeechManager();
    sm.speakCheer('Lucas', 'Parabéns pelo dia!', 'pt-BR');

    await new Promise((resolve) => setTimeout(resolve, 60));

    assert.equal(sm.getActiveEngine(), 'native');
    const diag = sm.getDiagnosticInfo();
    assert.match(diag.fallbackReason || '', /vazio/i);
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: non-audio Content-Type triggers native fallback', async () => {
  const env = setupTestEnvironment();
  try {
    globalThis.fetch = async () => {
      return new Response('<html>Error</html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' }
      });
    };

    const sm = new SpeechManager();
    sm.speakNextMission(sampleMission, 'Sofia', 'pt-BR');

    await new Promise((resolve) => setTimeout(resolve, 60));

    assert.equal(sm.getActiveEngine(), 'native');
    const diag = sm.getDiagnosticInfo();
    assert.match(diag.fallbackReason || '', /formato de áudio inválido/i);
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: stop() cancels Web Audio, SpeechSynthesis, and fetch without triggering fallback', async () => {
  const env = setupTestEnvironment();
  try {
    let fetchAborted = false;
    globalThis.fetch = async (_input, init) => {
      const signal = init?.signal;
      return new Promise((resolve, reject) => {
        signal?.addEventListener('abort', () => {
          fetchAborted = true;
          const err = new DOMException('The user aborted a request.', 'AbortError');
          reject(err);
        });
      });
    };

    const sm = new SpeechManager();
    sm.speakMission(sampleMission, 'pt-BR');

    // Executa cancelamento imediato
    sm.stop();

    await new Promise((resolve) => setTimeout(resolve, 50));

    assert.equal(fetchAborted, true);
    assert.equal(sm.getActiveId(), null);
    assert.equal(sm.getActiveEngine(), null);
    assert.equal(sm.getPlaybackState(), 'idle');

    // Fallback nativo NÃO deve ter sido acionado
    assert.equal(env.spokenUtterances.length, 0);
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: rapid consecutive requests cancel previous without race conditions', async () => {
  const env = setupTestEnvironment();
  try {
    const mockWav = new Uint8Array(100);
    let fetchCount = 0;

    globalThis.fetch = async () => {
      fetchCount++;
      await new Promise((res) => setTimeout(res, 30));
      return new Response(mockWav.buffer, {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' }
      });
    };

    const sm = new SpeechManager();

    // Primeira chamada rápida
    sm.speakMission(sampleMission, 'pt-BR');
    // Segunda chamada quase imediata para outra recompensa
    sm.speakReward(sampleReward, 'en-US');

    // Aguarda estabilização
    await new Promise((resolve) => setTimeout(resolve, 80));

    // Apenas a segunda requisição deve ser a ativa
    assert.equal(sm.getActiveId(), `reward-${sampleReward.id}`);
    assert.equal(sm.getActiveEngine(), 'kokoro');
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: decode failure in Web Audio falls back to HTMLAudioElement', async () => {
  const env = setupTestEnvironment();
  try {
    // Força falha no decodeAudioData do AudioContext
    env.audioCtx.shouldFailDecode = true;

    const mockWav = new Uint8Array(120);
    globalThis.fetch = async () => {
      return new Response(mockWav.buffer, {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' }
      });
    };

    const sm = new SpeechManager();
    sm.speakMission(sampleMission, 'pt-BR');

    await new Promise((resolve) => setTimeout(resolve, 60));

    // Deve ter tocado via HTMLAudioElement mantendo Kokoro ativo
    assert.equal(sm.getActiveEngine(), 'kokoro');
    assert.equal(sm.getPlaybackState(), 'playing');
  } finally {
    env.cleanup();
  }
});

test('SpeechManager: audioMemoryCache reuses synthesized buffer for identical text and lang', async () => {
  const env = setupTestEnvironment();
  try {
    const mockWav = new Uint8Array(150);
    let networkFetches = 0;

    globalThis.fetch = async () => {
      networkFetches++;
      return new Response(mockWav.buffer, {
        status: 200,
        headers: { 'Content-Type': 'audio/wav' }
      });
    };

    const sm = new SpeechManager();

    // 1ª reprodução (vai buscar na rede)
    sm.speakMission(sampleMission, 'pt-BR');
    await new Promise((res) => setTimeout(res, 50));
    assert.equal(networkFetches, 1);

    // Finaliza
    sm.stop();

    // 2ª reprodução idêntica (deve usar cache de memória sem nova chamada fetch)
    sm.speakMission(sampleMission, 'pt-BR');
    await new Promise((res) => setTimeout(res, 50));
    assert.equal(networkFetches, 1, 'Deveria ter reaproveitado do cache em memória');
  } finally {
    env.cleanup();
  }
});
