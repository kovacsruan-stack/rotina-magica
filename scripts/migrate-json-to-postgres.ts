import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

interface PersistedSnapshot {
  families: unknown[];
  sessions: unknown[];
  passwordResetTokens: unknown[];
  children: unknown[];
  missions: unknown[];
  completions: unknown[];
  transactions: unknown[];
  rewards: unknown[];
  redemptions: unknown[];
  familyMembers: unknown[];
  familyInviteTokens: unknown[];
  processedStripeEventIds: string[];
  [key: string]: unknown;
}

function readJsonSnapshot(filePath: string): PersistedSnapshot {
  const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('O arquivo JSON não contém um objeto de banco válido.');
  }

  const data = parsed as Record<string, unknown>;
  const requiredArrays = [
    'families',
    'sessions',
    'passwordResetTokens',
    'children',
    'missions',
    'completions',
    'transactions',
    'rewards',
    'redemptions'
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      throw new Error(`O arquivo JSON não possui a coleção "${key}" em formato de lista.`);
    }
  }

  return {
    ...data,
    families: data.families as unknown[],
    sessions: data.sessions as unknown[],
    passwordResetTokens: data.passwordResetTokens as unknown[],
    children: data.children as unknown[],
    missions: data.missions as unknown[],
    completions: data.completions as unknown[],
    transactions: data.transactions as unknown[],
    rewards: data.rewards as unknown[],
    redemptions: data.redemptions as unknown[],
    familyMembers: Array.isArray(data.familyMembers) ? data.familyMembers : [],
    familyInviteTokens: Array.isArray(data.familyInviteTokens) ? data.familyInviteTokens : [],
    processedStripeEventIds: Array.isArray(data.processedStripeEventIds)
      ? data.processedStripeEventIds.filter((id): id is string => typeof id === 'string')
      : []
  };
}

/**
 * Reject malformed snapshots before they can replace the PostgreSQL state.
 * This deliberately validates stable identity and tenant ownership without requiring
 * old ledger rows to reference children that may have since been archived/deleted.
 */
function validateSnapshotIntegrity(snapshot: PersistedSnapshot): void {
  const families = snapshot.families as Array<Record<string, unknown>>;
  const familyIds = new Set<string>();

  for (const [index, family] of families.entries()) {
    if (!family || typeof family !== 'object' || typeof family.id !== 'string' || !family.id.trim()) {
      throw new Error(`Família inválida na posição ${index}: ID ausente.`);
    }
    if (familyIds.has(family.id)) {
      throw new Error(`ID de família duplicado no arquivo de origem: ${family.id}.`);
    }
    familyIds.add(family.id);
  }

  const identityCollections: Array<[string, unknown[]]> = [
    ['children', snapshot.children],
    ['missions', snapshot.missions],
    ['completions', snapshot.completions],
    ['transactions', snapshot.transactions],
    ['rewards', snapshot.rewards],
    ['redemptions', snapshot.redemptions],
    ['familyMembers', snapshot.familyMembers]
  ];

  for (const [collectionName, collection] of identityCollections) {
    const ids = new Set<string>();
    for (const [index, item] of collection.entries()) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`Registro inválido em ${collectionName} na posição ${index}.`);
      }
      const record = item as Record<string, unknown>;
      if (typeof record.id !== 'string' || !record.id.trim()) {
        throw new Error(`Registro sem ID em ${collectionName} na posição ${index}.`);
      }
      if (ids.has(record.id)) {
        throw new Error(`ID duplicado em ${collectionName}: ${record.id}.`);
      }
      ids.add(record.id);

      if (typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
        throw new Error(`O registro ${record.id} em ${collectionName} aponta para uma família inexistente.`);
      }
    }
  }

  for (const [index, session] of snapshot.sessions.entries()) {
    if (!session || typeof session !== 'object' || Array.isArray(session)) {
      throw new Error(`Sessão inválida na posição ${index}.`);
    }
    const record = session as Record<string, unknown>;
    if (typeof record.token !== 'string' || !record.token || typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
      throw new Error(`Sessão inválida ou vinculada a uma família inexistente na posição ${index}.`);
    }
  }

  const resetHashes = new Set<string>();
  for (const [index, token] of snapshot.passwordResetTokens.entries()) {
    if (!token || typeof token !== 'object' || Array.isArray(token)) {
      throw new Error(`Token de recuperação inválido na posição ${index}.`);
    }
    const record = token as Record<string, unknown>;
    if (typeof record.tokenHash !== 'string' || !record.tokenHash || resetHashes.has(record.tokenHash)) {
      throw new Error(`Hash de recuperação ausente ou duplicado na posição ${index}.`);
    }
    if (typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
      throw new Error(`Token de recuperação vinculado a uma família inexistente na posição ${index}.`);
    }
    if (record.familyMemberId !== undefined) {
      const member = snapshot.familyMembers.find((item) =>
        item && typeof item === 'object' &&
        (item as Record<string, unknown>).id === record.familyMemberId &&
        (item as Record<string, unknown>).familyId === record.familyId
      );
      if (!member) {
        throw new Error(`Token de recuperação aponta para um responsável inexistente na posição ${index}.`);
      }
    }
    resetHashes.add(record.tokenHash);
  }

  const inviteHashes = new Set<string>();
  for (const [index, invite] of snapshot.familyInviteTokens.entries()) {
    if (!invite || typeof invite !== 'object' || Array.isArray(invite)) {
      throw new Error(`Convite inválido na posição ${index}.`);
    }
    const record = invite as Record<string, unknown>;
    if (typeof record.tokenHash !== 'string' || !record.tokenHash || inviteHashes.has(record.tokenHash)) {
      throw new Error(`Hash de convite ausente ou duplicado na posição ${index}.`);
    }
    if (typeof record.familyId !== 'string' || !familyIds.has(record.familyId)) {
      throw new Error(`Convite vinculado a uma família inexistente na posição ${index}.`);
    }
    inviteHashes.add(record.tokenHash);
  }

  if (snapshot.processedStripeEventIds.some((id) => typeof id !== 'string' || !id.trim())) {
    throw new Error('O registro de eventos Stripe processados contém um ID inválido.');
  }
  if (new Set(snapshot.processedStripeEventIds).size !== snapshot.processedStripeEventIds.length) {
    throw new Error('O registro de eventos Stripe processados contém IDs duplicados.');
  }
}

function countBusinessRecords(data: Record<string, unknown>): number {
  return [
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
  ].reduce((total, key) => total + (Array.isArray(data[key]) ? (data[key] as unknown[]).length : 0), 0);
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('Defina DATABASE_URL antes de executar a migração.');
  }

  const sourcePath = path.resolve(process.cwd(), process.env.JSON_IMPORT_PATH || 'data/rotina-magica-db.json');
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Arquivo de origem não encontrado: ${sourcePath}`);
  }

  const snapshot = readJsonSnapshot(sourcePath);
  validateSnapshotIntegrity(snapshot);
  const dryRun = process.argv.includes('--dry-run');
  const familyCount = snapshot.families.length;
  const childCount = snapshot.children.length;
  const missionCount = snapshot.missions.length;
  const completionCount = snapshot.completions.length;
  const transactionCount = snapshot.transactions.length;

  console.info('[Migration] Origem:', sourcePath);
  console.info('[Migration] Registros:', {
    families: familyCount,
    children: childCount,
    missions: missionCount,
    completions: completionCount,
    transactions: transactionCount
  });

  if (dryRun) {
    console.info('[Migration] Dry-run: nenhum dado foi alterado.');
    return;
  }

  const pool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5_000,
    ssl: process.env.DATABASE_SSL === 'true'
      ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' }
      : undefined,
    application_name: 'rotina-magica-json-migration'
  });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS rotina_magica_state (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        version BIGINT NOT NULL DEFAULT 1,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<{ data: Record<string, unknown> }>(
        'SELECT data FROM rotina_magica_state WHERE id = 1 FOR UPDATE'
      );

      if (result.rowCount === 1 && countBusinessRecords(result.rows[0].data) > 0) {
        throw new Error(
          'O PostgreSQL já contém dados de família. A migração foi cancelada para evitar sobrescrever informações existentes.'
        );
      }

      if (result.rowCount === 1) {
        await client.query(
          `UPDATE rotina_magica_state
           SET data = $1::jsonb, version = version + 1, updated_at = NOW()
           WHERE id = 1`,
          [JSON.stringify(snapshot)]
        );
      } else {
        await client.query(
          'INSERT INTO rotina_magica_state (id, version, data) VALUES (1, 1, $1::jsonb)',
          [JSON.stringify(snapshot)]
        );
      }

      await client.query('COMMIT');
      console.info('[Migration] Migração concluída. Faça uma validação da aplicação antes de reativar o tráfego.');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error('[Migration] Falha:', error instanceof Error ? error.message : 'erro desconhecido');
  process.exitCode = 1;
});
