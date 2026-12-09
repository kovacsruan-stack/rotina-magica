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
  protected memoryDb: DatabaseSchema;
  protected queue: Promise<any> = Promise.resolve();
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

export class SupabaseSnapshotStore extends JsonDbStore {
  private readonly client: SupabaseRestClient;
  private revision = 0;

  constructor(config: NonNullable<ReturnType<typeof getSupabaseConfig>>) {
    super({ persistToDisk: false });
    this.client = new SupabaseRestClient({ ...config, schema: 'public' });
  }

  async initialize(): Promise<void> {
    const table = await this.client.from('rotina_magica_app_state');
    const result = await table.select('*');
    if (result.error) throw new Error(`Supabase read failed: ${result.error}`);
    const row = result.data?.[0];
    if (row) {
      if (!row.data || typeof row.data !== 'object') {
        throw new Error('Supabase app_state row has invalid data.');
      }
      // Keep snapshots written by older app versions compatible with the current schema.
      // Missing collections are initialized as empty arrays before request handlers use them.
      this.memoryDb = normalizeSchema(row.data);
      this.revision = Number(row.revision) || 0;
    } else {
      const seed = createInitialDatabase();
      const inserted = await table.upsert({
        id: 1,
        revision: 0,
        data: seed,
        updated_at: new Date().toISOString()
      }, 'id');
      if (inserted.error) throw new Error(`Supabase initialization failed: ${inserted.error}`);
      this.memoryDb = seed;
      this.revision = 0;
    }
  }

  override transact<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    const task = this.queue.then(async () => {
      const snapshotBefore = structuredClone(this.memoryDb);
      const revisionBefore = this.revision;
      try {
        const result = await fn(this.memoryDb);
        const table = await this.client.from('rotina_magica_app_state');
        // Optimistic concurrency control: only commit if the persisted revision is unchanged.
        // This prevents one application instance from silently overwriting another instance's update.
        const saved = await table.update({
          revision: revisionBefore + 1,
          data: this.memoryDb,
          updated_at: new Date().toISOString()
        }, `id=eq.1&revision=eq.${revisionBefore}`);
        if (saved.error) throw new Error(`Supabase write failed: ${saved.error}`);
        if (!saved.data || saved.data.length === 0) {
          // Refresh this instance so subsequent requests do not remain stuck on a stale revision.
          const current = await table.select('*');
          const currentRow = current.data?.[0];
          if (!current.error && currentRow?.data && typeof currentRow.data === 'object') {
            this.memoryDb = normalizeSchema(currentRow.data);
            this.revision = Number(currentRow.revision) || 0;
          }
          throw new Error('Supabase revision conflict: state changed in another process; current snapshot refreshed when available. Retry the operation.');
        }
        this.revision = revisionBefore + 1;
        return result;
      } catch (err) {
        // On a detected revision conflict, keep the refreshed remote snapshot if available.
        const isRevisionConflict = err instanceof Error && err.message.startsWith('Supabase revision conflict:');
        if (!isRevisionConflict) {
          this.memoryDb = snapshotBefore;
          this.revision = revisionBefore;
        }
        throw err;
      }
    });
    this.queue = task.catch(() => null);
    return task;
  }
}

const supabaseConfig = getSupabaseConfig();
export const dbStore = supabaseConfig
  ? new SupabaseSnapshotStore(supabaseConfig)
  : new JsonDbStore();
