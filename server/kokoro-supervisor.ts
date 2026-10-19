import { spawn, execSync, ChildProcess } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

export interface KokoroStatus {
  status: string;
  engine?: string;
  version?: string;
  languages?: string[];
  voices?: Record<string, string>;
}

export interface KokoroStartResult {
  started: boolean;
  reused: boolean;
  pid?: number;
  error?: string;
  url: string;
}

export interface KokoroStartOptions {
  serviceUrl?: string;
  scriptPath?: string;
  timeoutMs?: number;
  pollIntervalMs?: number;
  logger?: (level: 'info' | 'warn' | 'error', message: string) => void;
}

const DEFAULT_SERVICE_URL = 'http://127.0.0.1:8765';
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_POLL_INTERVAL_MS = 500;

/**
 * Consulta o endpoint de saúde do Kokoro TTS (/health) com timeout rápido.
 */
export async function isKokoroHealthy(
  serviceUrl: string = DEFAULT_SERVICE_URL,
  timeoutMs: number = 2_000
): Promise<{ healthy: boolean; data?: KokoroStatus }> {
  const url = serviceUrl.replace(/\/+$/, '') + '/health';
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) {
      return { healthy: false };
    }
    const data = (await res.json()) as KokoroStatus;
    if (data && data.status === 'ok') {
      return { healthy: true, data };
    }
    return { healthy: false };
  } catch {
    return { healthy: false };
  }
}

/**
 * Encerra de forma limpa e segura apenas o processo Kokoro iniciado por este supervisor.
 * No Windows, utiliza 'taskkill /PID <pid> /T /F' para encerrar a árvore do processo filho
 * (PowerShell + Python) sem afetar processos preexistentes ou de outros projetos (como Kovian).
 */
export function stopKokoroProcess(
  pid: number | undefined,
  logger?: (level: 'info' | 'warn' | 'error', message: string) => void
): void {
  if (!pid || typeof pid !== 'number' || pid <= 0) {
    return;
  }

  const log = logger || ((_, msg) => console.log(msg));

  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGTERM');
    }
    log('info', `[Kokoro Supervisor] Processo filho PID ${pid} encerrado com sucesso.`);
  } catch (err: unknown) {
    // Se o processo já tiver encerrado ou não existir, ignorar silenciosamente
    const message = err instanceof Error ? err.message : String(err);
    if (!message.includes('not found') && !message.includes('não encontrado')) {
      log('warn', `[Kokoro Supervisor] Aviso ao encerrar PID ${pid}: ${message}`);
    }
  }
}

/**
 * Inicia o Kokoro TTS a partir de tts-kokoro/start.ps1 respeitando as dependências e o ambiente Python.
 * Se uma instância saudável já estiver em execução na porta 8765, reutiliza-a sem criar outra.
 */
export async function startKokoroViaScript(
  options: KokoroStartOptions = {}
): Promise<KokoroStartResult> {
  const serviceUrl = (options.serviceUrl || process.env.KOKORO_TTS_URL || DEFAULT_SERVICE_URL).replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const log = options.logger || ((level, msg) => {
    if (level === 'error') console.error(msg);
    else if (level === 'warn') console.warn(msg);
    else console.log(msg);
  });

  // 1. Verifica se já existe uma instância saudável em execução
  const initialCheck = await isKokoroHealthy(serviceUrl, 1_500);
  if (initialCheck.healthy) {
    log('info', `[Kokoro Supervisor] Instância existente detectada e saudável em ${serviceUrl} (reutilizando sem duplicar).`);
    return {
      started: false,
      reused: true,
      url: serviceUrl
    };
  }

  // 2. Localiza o script start.ps1 e o ambiente virtual Python
  const rootDir = process.cwd();
  const scriptPath = options.scriptPath || path.resolve(rootDir, 'tts-kokoro', 'start.ps1');
  const ttsDir = path.dirname(scriptPath);
  const pythonPath = path.resolve(ttsDir, '.venv', 'Scripts', 'python.exe');

  if (!fs.existsSync(scriptPath)) {
    const errorMsg = `Script de inicialização não encontrado: ${scriptPath}`;
    log('error', `[Kokoro Supervisor] ${errorMsg}`);
    return { started: false, reused: false, error: errorMsg, url: serviceUrl };
  }

  if (!fs.existsSync(pythonPath)) {
    const errorMsg =
      `Ambiente virtual Python não encontrado em ${pythonPath}. ` +
      `Execute 'powershell -ExecutionPolicy Bypass -File .\\tts-kokoro\\setup.ps1' com Python 3.12 para configurar.`;
    log('warn', `[Kokoro Supervisor] ${errorMsg}`);
    return { started: false, reused: false, error: errorMsg, url: serviceUrl };
  }

  log('info', `[Kokoro Supervisor] Iniciando serviço Kokoro TTS via ${path.basename(scriptPath)}...`);

  // 3. Spawna o PowerShell executando start.ps1 no Windows
  let child: ChildProcess;
  const stderrBuffer: string[] = [];
  const stdoutBuffer: string[] = [];

  try {
    const isWin = process.platform === 'win32';
    const shellCmd = isWin ? 'powershell.exe' : 'pwsh';
    const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath];

    child = spawn(shellCmd, args, {
      cwd: ttsDir,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8'
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: false
    });

    child.stdout?.on('data', (chunk: Buffer) => {
      const line = chunk.toString();
      stdoutBuffer.push(line);
      if (stdoutBuffer.length > 50) stdoutBuffer.shift();
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      const line = chunk.toString();
      stderrBuffer.push(line);
      if (stderrBuffer.length > 50) stderrBuffer.shift();
    });
  } catch (spawnErr: unknown) {
    const errorMsg = `Falha ao executar o comando do shell: ${spawnErr instanceof Error ? spawnErr.message : String(spawnErr)}`;
    log('error', `[Kokoro Supervisor] ${errorMsg}`);
    return { started: false, reused: false, error: errorMsg, url: serviceUrl };
  }

  const childPid = child.pid;
  let childExited = false;
  let exitCode: number | null = null;

  child.on('exit', (code) => {
    childExited = true;
    exitCode = code;
  });

  // 4. Aguarda o endpoint /health responder dentro do timeout configurado
  const startTime = Date.now();
  while (Date.now() - startTime < timeoutMs) {
    if (childExited) {
      const recentLogs = stderrBuffer.join('').trim() || stdoutBuffer.join('').trim() || 'Sem detalhes no log.';
      const errorMsg = `Processo do Kokoro (PID: ${childPid}) encerrou prematuramente com código ${exitCode}. Detalhes: ${recentLogs}`;
      log('error', `[Kokoro Supervisor] ${errorMsg}`);
      return { started: false, reused: false, error: errorMsg, url: serviceUrl };
    }

    const check = await isKokoroHealthy(serviceUrl, 1_000);
    if (check.healthy) {
      log('info', `[Kokoro Supervisor] Kokoro TTS operacional e pronto em ${serviceUrl} (PID: ${childPid}).`);
      return {
        started: true,
        reused: false,
        pid: childPid,
        url: serviceUrl
      };
    }

    await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
  }

  // Se excedeu o tempo limite, finaliza o processo criado e relata erro compreensível
  stopKokoroProcess(childPid, log);
  const timeoutMsg =
    `Tempo limite de ${Math.round(timeoutMs / 1000)}s excedido aguardando resposta em ${serviceUrl}/health. ` +
    `O processo filho foi encerrado. O Rotina Mágica continuará utilizando a síntese do navegador.`;
  log('warn', `[Kokoro Supervisor] ${timeoutMsg}`);

  return {
    started: false,
    reused: false,
    error: timeoutMsg,
    url: serviceUrl
  };
}
