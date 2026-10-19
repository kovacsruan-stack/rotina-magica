import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startKokoroViaScript, stopKokoroProcess } from '../server/kokoro-supervisor.ts';
import { startServer } from '../server.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const args = process.argv.slice(2);
  const skipTts = args.includes('--no-tts') || process.env.NO_TTS === '1' || process.env.NO_TTS === 'true';

  let startedChildPid: number | undefined;

  const cleanup = () => {
    if (startedChildPid) {
      console.log(`\n🛑 [Dev] Finalizando Kokoro TTS (PID: ${startedChildPid}) iniciado nesta sessão...`);
      stopKokoroProcess(startedChildPid);
      startedChildPid = undefined;
    }
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  process.on('exit', () => {
    cleanup();
  });

  if (skipTts) {
    console.log('ℹ️ [Dev] Inicialização do Kokoro TTS desativada (--no-tts ou NO_TTS=1). Usando Web Speech API.');
  } else {
    console.log('🔄 [Dev] Verificando integração com o serviço Kokoro TTS...');
    const result = await startKokoroViaScript({
      timeoutMs: 35_000,
      logger: (level, msg) => {
        if (level === 'error') {
          console.error(`❌ ${msg}`);
        } else if (level === 'warn') {
          console.warn(`⚠️ ${msg}`);
        } else {
          console.log(`ℹ️ ${msg}`);
        }
      }
    });

    if (result.reused) {
      console.log(`✨ [Kokoro TTS] Instância existente detectada e reutilizada em ${result.url}.`);
    } else if (result.started && result.pid) {
      startedChildPid = result.pid;
      console.log(`✨ [Kokoro TTS] Serviço de voz neural iniciado com sucesso (PID: ${result.pid}) em ${result.url}.`);
    } else if (result.error) {
      console.warn(`⚠️ [Kokoro TTS] Kokoro indisponível: ${result.error}`);
      console.log('ℹ️ [Kokoro TTS] O Rotina Mágica funcionará normalmente com o fallback automático (Web Speech API).');
    }
  }

  // Inicia o servidor Express + Vite do Rotina Mágica na porta 3001
  await startServer();
}

main().catch((err) => {
  console.error('❌ [Dev] Erro fatal durante a inicialização:', err);
  process.exit(1);
});
