import fs from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';
import type { DatabaseSchema } from '../src/domain/types.ts';
import { shouldApplySnapshotVersion } from '../src/domain/persistence.ts';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'rotina-magica-db.json');
const DATABASE_URL = process.env.DATABASE_URL?.trim();
const POSTGRES_ENABLED = Boolean(DATABASE_URL);

function createInitialDatabase(): DatabaseSchema {
  return {
    families: [],
    sessions: [],
    passwordResetTokens: [],
    children: [],
    missions: [],
    familyMembers: [],
    familyInviteTokens: [],
    completions: [],
    transactions: [],
    rewards: [],
    redemptions: [],
    processedStripeEventIds: []
  };
}

function normalizeDatabase(value: unknown): DatabaseSchema {
  const initial = createInitialDatabase();
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('O estado persistido do Rotina Mágica possui formato inválido.');
  }

  const parsed = value as Partial<DatabaseSchema>;
  const arrayFields: Array<keyof DatabaseSchema> = [
    'families',
    'sessions',
    'passwordResetTokens',
    'children',
    'missions',
    'completions',
    'transactions',
    'rewards',
    'redemptions',
    'familyMembers',
    'familyInviteTokens',
    'processedStripeEventIds'
  ];
  const normalized = { ...initial, ...parsed } as DatabaseSchema;

  for (const field of arrayFields) {
    const value = (parsed as Record<string, unknown>)[field];
    if (value === undefined) {
      // Backward-compatible defaults for fields introduced after older JSON snapshots were written.
      (normalized as unknown as Record<string, unknown>)[field] = initial[field];
      continue;
    }
    if (!Array.isArray(value)) {
      throw new Error(`A coleção persistida "${String(field)}" está corrompida; o arquivo foi preservado sem alterações.`);
    }
  }
  return normalized;
}

class ApplicationStore {
  private memoryDb: DatabaseSchema;
  private queue: Promise<unknown> = Promise.resolve();
  private pool: Pool | null = null;
  private initialized = false;
  // Prevent an older overlapping refresh from replacing a newer committed in-memory snapshot.
  private postgresVersion = 0;

  constructor() {
    // A production PostgreSQL deployment must import existing JSON data explicitly through the migration utility.
    // Never bootstrap the live database silently from a possibly stale file on the application server.
    this.memoryDb = POSTGRES_ENABLED ? createInitialDatabase() : this.loadFromDisk();
    if (POSTGRES_ENABLED) {
      this.pool = new Pool({
        connectionString: DATABASE_URL,
        max: Math.max(2, Math.min(20, Number(process.env.PG_POOL_MAX) || 10)),
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 5_000,
        ssl: process.env.DATABASE_SSL === 'true'
          ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' }
          : undefined,
        application_name: 'rotina-magica'
      });
      this.pool.on('error', (error) => {
        console.error('[DbStore] Erro inesperado no pool PostgreSQL:', error.message);
      });
    }
  }

  private loadFromDisk(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        return normalizeDatabase(JSON.parse(raw));
      }
    } catch (error) {
      // Never silently overwrite an existing but unreadable database file.
      if (fs.existsSync(DB_FILE)) {
        throw new Error(
          `Não foi possível ler ${DB_FILE}; o arquivo foi preservado. ${error instanceof Error ? error.message : ''}`
        );
      }
    }

    const initial = createInitialDatabase();
    if (!POSTGRES_ENABLED) this.saveToDisk(initial);
    return initial;
  }

  private saveToDisk(data: DatabaseSchema): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const temporaryFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600 });
    fs.renameSync(temporaryFile, DB_FILE);
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.pool) {
      await this.pool.query(`
        CREATE TABLE IF NOT EXISTS rotina_magica_state (
          id SMALLINT PRIMARY KEY CHECK (id = 1),
          version BIGINT NOT NULL DEFAULT 1,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await this.pool.query(
        `INSERT INTO rotina_magica_state (id, version, data)
         VALUES (1, 1, $1::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify(this.memoryDb)]
      );

      await this.refresh();
      console.info('[DbStore] PostgreSQL habilitado; estado persistido em rotina_magica_state.');
    } else {
      console.warn('[DbStore] DATABASE_URL não configurada; usando armazenamento JSON local. Não recomendado para produção multi-instância.');
    }

    this.initialized = true;
  }

  async refresh(): Promise<void> {
    if (!this.pool) return;
    const result = await this.pool.query<{ version: string; data: unknown }>(
      'SELECT version, data FROM rotina_magica_state WHERE id = 1'
    );
    if (result.rowCount !== 1) {
      throw new Error('O registro de estado principal não existe no PostgreSQL.');
    }

    const incomingVersion = Number(result.rows[0].version);
    if (!Number.isSafeInteger(incomingVersion) || incomingVersion < 1) {
      throw new Error('A versão do estado principal no PostgreSQL é inválida.');
    }

    // Concurrent HTTP requests can refresh simultaneously. Never let a slow response
    // overwrite a newer transaction committed by another request in this process.
    if (shouldApplySnapshotVersion(this.postgresVersion, incomingVersion)) {
      this.memoryDb = normalizeDatabase(result.rows[0].data);
      this.postgresVersion = incomingVersion;
    }
  }

  read<T>(fn: (db: DatabaseSchema) => T): T {
    return fn(this.memoryDb);
  }

  transact<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    const task = this.queue.then(async () => {
      if (this.pool) return this.transactPostgres(fn);

      // Draft a copy so thrown mutations never leak into the active in-memory state.
      const draft = structuredClone(this.memoryDb);
      const result = await fn(draft);
      this.saveToDisk(draft);
      this.memoryDb = draft;
      return result;
    });

    this.queue = task.catch(() => undefined);
    return task;
  }

  private async transactPostgres<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    if (!this.pool) throw new Error('PostgreSQL não está configurado.');
    const client: PoolClient = await this.pool.connect();

    try {
      await client.query('BEGIN');
      // A singleton row lock serializes writes across server instances as well as in this process.
      const selected = await client.query<{ version: string; data: unknown }>(
        'SELECT version, data FROM rotina_magica_state WHERE id = 1 FOR UPDATE'
      );
      if (selected.rowCount !== 1) throw new Error('O estado principal não existe no PostgreSQL.');

      const draft = normalizeDatabase(selected.rows[0].data);
      const result = await fn(draft);
      await client.query(
        `UPDATE rotina_magica_state
         SET data = $1::jsonb, version = version + 1, updated_at = NOW()
         WHERE id = 1`,
        [JSON.stringify(draft)]
      );
      await client.query('COMMIT');
      const committedVersion = Number(selected.rows[0].version) + 1;
      // A refresh may have observed a newer commit from another instance while this
      // transaction was awaiting COMMIT. Do not roll the local snapshot backward.
      if (shouldApplySnapshotVersion(this.postgresVersion, committedVersion)) {
        this.memoryDb = draft;
        this.postgresVersion = committedVersion;
      }
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}

export const dbStore = new ApplicationStore();
