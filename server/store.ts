import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSchema } from '../src/domain/types.ts';
import { getSupabaseConfig, SupabaseRestClient } from './supabase-client.ts';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = process.env.ROTINA_MAGICA_DB_FILE || path.join(DATA_DIR, 'rotina-magica-db.json');
const DB_TMP_FILE = `${DB_FILE}.tmp`;
const DB_BAK_FILE = `${DB_FILE}.bak`;

export function createInitialDatabase(): DatabaseSchema {
  return {
    families: [],
    sessions: [],
    passwordResetTokens: [],
    children: [],
    missions: [],
    completions: [],
    transactions: [],
    rewards: [],
    redemptions: [],
    billingEvents: []
  };
}

function normalizeSchema(parsed: any): DatabaseSchema {
  return {
    families: Array.isArray(parsed?.families) ? parsed.families : [],
    sessions: Array.isArray(parsed?.sessions) ? parsed.sessions : [],
    passwordResetTokens: Array.isArray(parsed?.passwordResetTokens) ? parsed.passwordResetTokens : [],
    children: Array.isArray(parsed?.children) ? parsed.children : [],
    missions: Array.isArray(parsed?.missions) ? parsed.missions : [],
    completions: Array.isArray(parsed?.completions) ? parsed.completions : [],
    transactions: Array.isArray(parsed?.transactions) ? parsed.transactions : [],
    rewards: Array.isArray(parsed?.rewards) ? parsed.rewards : [],
    redemptions: Array.isArray(parsed?.redemptions) ? parsed.redemptions : [],
    billingEvents: Array.isArray(parsed?.billingEvents) ? parsed.billingEvents : []
  };
}

export class JsonDbStore {
  private memoryDb: DatabaseSchema;
  private queue: Promise<any> = Promise.resolve();
  private readonly filePath: string;
  private readonly tmpPath: string;
  private readonly bakPath: string;
  private readonly persistToDisk: boolean;

  constructor(options?: { filePath?: string; persistToDisk?: boolean }) {
    this.filePath = options?.filePath || DB_FILE;
    this.tmpPath = `${this.filePath}.tmp`;
    this.bakPath = `${this.filePath}.bak`;
    this.persistToDisk = options?.persistToDisk ?? (process.env.DB_PERSIST_TO_DISK !== 'false');
    this.memoryDb = this.persistToDisk ? this.loadFromDisk() : createInitialDatabase();
  }

  public resetForTesting(initial?: DatabaseSchema): void {
    this.memoryDb = initial ? JSON.parse(JSON.stringify(initial)) : createInitialDatabase();
  }

  public getSnapshot(): DatabaseSchema {
    return JSON.parse(JSON.stringify(this.memoryDb));
  }

  private loadFromDisk(): DatabaseSchema {
    // 1. Tenta carregar o arquivo principal
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.families)) {
          return normalizeSchema(parsed);
        }
      }
    } catch (err) {
      console.warn('[DbStore] Arquivo principal corrompido ou ilegível, tentando recuperar backup:', err);
    }

    // 2. Fallback automático para o arquivo de backup (.bak) caso o principal tenha falhado
    try {
      if (fs.existsSync(this.bakPath)) {
        const rawBak = fs.readFileSync(this.bakPath, 'utf-8');
        const parsedBak = JSON.parse(rawBak);
        if (parsedBak && typeof parsedBak === 'object' && Array.isArray(parsedBak.families)) {
          const recovered = normalizeSchema(parsedBak);
          this.saveToDisk(recovered);
          return recovered;
        }
      }
    } catch (bakErr) {
      console.warn('[DbStore] Backup também indisponível, iniciando base limpa:', bakErr);
    }

    const initial = createInitialDatabase();
    this.saveToDisk(initial);
    return initial;
  }

  private saveToDisk(data: DatabaseSchema): void {
    if (!this.persistToDisk) return;

    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const serialized = JSON.stringify(data, null, 2);

      // Escrita atômica: grava primeiro em arquivo temporário (.tmp)
      fs.writeFileSync(this.tmpPath, serialized, 'utf-8');

      // Mantém cópia de segurança (.bak) do último estado válido antes de substituir
      if (fs.existsSync(this.filePath)) {
        try {
          fs.copyFileSync(this.filePath, this.bakPath);
        } catch {
          // Segue caso o backup não possa ser copiado
        }
      }

      // Substituição atômica
      fs.renameSync(this.tmpPath, this.filePath);
    } catch (err) {
      // Never report a transaction as successful when durable persistence failed.
      // Let transact() roll back the in-memory snapshot and return the failure to the caller.
      console.error('[DbStore] Erro ao persistir dados em disco de forma atômica:', err);
      throw err;
    }
  }

  read<T>(fn: (db: DatabaseSchema) => T): T {
    return fn(this.memoryDb);
  }

  transact<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    const task = this.queue.then(async () => {
      // Snapshot antes da transação para garantir rollback atômico em caso de erro
      const snapshotBefore = structuredClone(this.memoryDb);
      try {
        const result = await fn(this.memoryDb);
        this.saveToDisk(this.memoryDb);
        return result;
      } catch (err) {
        // Reverte qualquer mutação parcial em memória se a transação falhar
        this.memoryDb = snapshotBefore;
        throw err;
      }
    });

    this.queue = task.catch(() => {
      // Evita rejeição não tratada na cadeia de fila mantendo próximas transações funcionais
      return null;
    });

    return task;
  }
}

/**
 * Persistent Supabase store backed by a single JSONB state row and an atomic
 * compare-and-swap RPC. Existing domain code remains compatible while production
 * stops relying on an ephemeral container disk.
 *
 * Conflicting writes fail closed instead of overwriting newer state. Call
 * initialize() before accepting requests.
 */
export class SupabaseDbStore {
  private readonly client: SupabaseRestClient;
  private memoryDb: DatabaseSchema = createInitialDatabase();
  private version = -1;
  private queue: Promise<unknown> = Promise.resolve();
  private initialized = false;

  constructor(config = getSupabaseConfig()) {
    if (!config) throw new Error('Configuração Supabase ausente ou inválida.');
    this.client = new SupabaseRestClient(config);
  }

  async initialize(): Promise<void> {
    const result = await (await this.client.from('app_state')).select('id,version,payload');
    if (result.error) throw new Error('Não foi possível carregar estado do Supabase: ' + result.error);
    const row = (result.data || []).find((item: any) => item.id === 'singleton');
    if (!row || !row.payload || typeof row.payload !== 'object' || !Number.isInteger(Number(row.version))) {
      throw new Error('Estado inicial ausente/inválido no Supabase. Aplique a migração e inicialize a linha singleton antes do deploy.');
    }
    this.memoryDb = normalizeSchema(row.payload);
    this.version = Number(row.version);
    this.initialized = true;
  }

  resetForTesting(initial?: DatabaseSchema): void {
    this.memoryDb = initial ? structuredClone(initial) : createInitialDatabase();
    this.version = 0;
    this.initialized = true;
  }

  getSnapshot(): DatabaseSchema {
    return structuredClone(this.memoryDb);
  }

  read<T>(fn: (db: DatabaseSchema) => T): T {
    if (!this.initialized) throw new Error('SupabaseDbStore ainda não foi inicializado.');
    return fn(this.memoryDb);
  }

  transact<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    const task = this.queue.then(async () => {
      if (!this.initialized) throw new Error('SupabaseDbStore ainda não foi inicializado.');
      const before = structuredClone(this.memoryDb);
      const expectedVersion = this.version;
      let persistenceAttempted = false;
      try {
        const result = await fn(this.memoryDb);
        persistenceAttempted = true;
        const saved = await this.client.rpc('save_app_state', {
          p_expected_version: expectedVersion,
          p_payload: this.memoryDb
        });
        if (saved.error) throw new Error('Falha ao persistir estado no Supabase: ' + saved.error);
        const row = Array.isArray(saved.data) ? saved.data[0] : saved.data;
        if (!row || row.saved !== true || !Number.isInteger(Number(row.version))) {
          await this.initialize();
          throw new Error('Conflito de persistência: outro processo atualizou o estado. A operação não foi confirmada; tente novamente.');
        }
        this.version = Number(row.version);
        return result;
      } catch (err) {
        if (!persistenceAttempted) {
          this.memoryDb = before;
        } else {
          try { await this.initialize(); } catch { this.memoryDb = before; }
        }
        throw err;
      }
    });
    this.queue = task.catch(() => null);
    return task;
  }
}

const supabaseStoreRequested =
  process.env.NODE_ENV === 'production' &&
  process.env.ROTINA_MAGICA_PERSISTENCE_ADAPTER === 'supabase-jsonb-v1';

export const dbStore = supabaseStoreRequested
  ? new SupabaseDbStore()
  : new JsonDbStore();
