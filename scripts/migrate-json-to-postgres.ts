import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { validateSnapshotIntegrity, type PersistedSnapshot } from '../src/domain/migration-validation.ts';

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

  for (const key of ['familyMembers', 'familyInviteTokens', 'processedStripeEventIds']) {
    if (data[key] !== undefined && !Array.isArray(data[key])) {
      throw new Error(`A coleção opcional "${key}" existe, mas não está em formato de lista. O arquivo foi preservado sem alterações.`);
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
    familyMembers: data.familyMembers === undefined ? [] : data.familyMembers as unknown[],
    familyInviteTokens: data.familyInviteTokens === undefined ? [] : data.familyInviteTokens as unknown[],
    // Preserve malformed entries so validateSnapshotIntegrity rejects them instead of silently dropping ledger history.
    processedStripeEventIds: data.processedStripeEventIds === undefined
      ? []
      : data.processedStripeEventIds as string[]
  };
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
