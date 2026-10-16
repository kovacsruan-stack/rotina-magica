import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSchema, Family } from '../src/domain/types.ts';
import { hashSecretSecure } from '../src/domain/security.ts';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'rotina-magica-db.json');

function createInitialDatabase(): DatabaseSchema {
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
    processedStripeEventIds: []
  };
}

class JsonDbStore {
  private memoryDb: DatabaseSchema;
  private queue: Promise<any> = Promise.resolve();

  constructor() {
    this.memoryDb = this.loadFromDisk();
  }

  private loadFromDisk(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.families)) {
          // Add new fields safely when reading JSON files written by an older version.
          return {
            ...createInitialDatabase(),
            ...parsed,
            processedStripeEventIds: Array.isArray(parsed.processedStripeEventIds)
              ? parsed.processedStripeEventIds
              : []
          };
        }
      }
    } catch (err) {
      console.warn('[DbStore] Erro ao carregar base de dados existente, iniciando padrão:', err);
    }

    const initial = createInitialDatabase();
    this.saveToDisk(initial);
    return initial;
  }

  private saveToDisk(data: DatabaseSchema): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.error('[DbStore] Erro ao persistir dados em disco:', err);
    }
  }

  read<T>(fn: (db: DatabaseSchema) => T): T {
    return fn(this.memoryDb);
  }

  transact<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
    const task = this.queue.then(async () => {
      const result = await fn(this.memoryDb);
      this.saveToDisk(this.memoryDb);
      return result;
    });

    this.queue = task.catch((err) => {
      // Evita rejeição não tratada na cadeia de fila
      return null;
    });

    return task;
  }
}

export const dbStore = new JsonDbStore();
