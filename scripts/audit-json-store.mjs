#!/usr/bin/env node
/**
 * Read-only pre-migration audit for Rotina Mágica's JSON store.
 *
 * Usage:
 *   node scripts/audit-json-store.mjs [path-to-json]
 *
 * This tool never changes the source file and never prints family names,
 * emails, password hashes, PIN hashes, session tokens or reset tokens.
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const inputPath = path.resolve(process.argv[2] ?? 'data/rotina-magica-db.json');

const collectionNames = [
  'families',
  'children',
  'missions',
  'completions',
  'transactions',
  'rewards',
  'redemptions',
  'sessions',
  'passwordResetTokens',
  'processedStripeEventIds'
];

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function duplicateValues(values) {
  const seen = new Set();
  const duplicates = new Set();
  for (const value of values) {
    if (typeof value !== 'string' || value.length === 0) continue;
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function collectIds(items) {
  return new Set(items.filter(isObject).map((item) => item.id).filter((id) => typeof id === 'string'));
}

function mainAudit(db, raw) {
  const errors = [];
  const warnings = [];
  if (!isObject(db)) throw new Error('A raiz do JSON precisa ser um objeto.');

  for (const name of collectionNames.slice(0, 9)) {
    if (!Array.isArray(db[name])) errors.push(`Coleção ausente ou inválida: ${name}`);
  }
  if (errors.length) return { errors, warnings, counts: {}, relations: {} };

  const counts = Object.fromEntries(collectionNames.map((name) => [
    name,
    Array.isArray(db[name]) ? db[name].length : 0
  ]));
  const families = db.families;
  const children = db.children;
  const missions = db.missions;
  const completions = db.completions;
  const transactions = db.transactions;
  const rewards = db.rewards;
  const redemptions = db.redemptions;

  const familyIds = collectIds(families);
  const entities = [
    ['families', families], ['children', children], ['missions', missions],
    ['completions', completions], ['transactions', transactions],
    ['rewards', rewards], ['redemptions', redemptions]
  ];
  const duplicateIds = {};
  for (const [name, rows] of entities) {
    const duplicates = duplicateValues(rows.filter(isObject).map((row) => row.id));
    if (duplicates.length) duplicateIds[name] = duplicates.length;
  }
  if (Object.keys(duplicateIds).length) warnings.push('Existem IDs duplicados em uma ou mais coleções.');

  const orphans = {
    childrenWithoutFamily: children.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    missionsWithoutFamily: missions.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    missionsWithMissingSpecificChild: missions.filter((x) => isObject(x) && x.childId !== 'all'
      && !children.some((c) => isObject(c) && c.id === x.childId && c.familyId === x.familyId)).length,
    completionsWithoutFamily: completions.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    completionsWithoutMission: completions.filter((x) => isObject(x)
      && !missions.some((m) => isObject(m) && m.id === x.missionId && m.familyId === x.familyId)).length,
    completionsWithoutChild: completions.filter((x) => isObject(x)
      && !children.some((c) => isObject(c) && c.id === x.childId && c.familyId === x.familyId)).length,
    transactionsWithoutFamily: transactions.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    transactionsWithoutChild: transactions.filter((x) => isObject(x)
      && !children.some((c) => isObject(c) && c.id === x.childId && c.familyId === x.familyId)).length,
    rewardsWithoutFamily: rewards.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    rewardsWithMissingSpecificChild: rewards.filter((x) => isObject(x) && x.authorizedChildId !== 'all'
      && !children.some((c) => isObject(c) && c.id === x.authorizedChildId && c.familyId === x.familyId)).length,
    redemptionsWithoutFamily: redemptions.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    redemptionsWithoutReward: redemptions.filter((x) => isObject(x)
      && !rewards.some((r) => isObject(r) && r.id === x.rewardId && r.familyId === x.familyId)).length,
    redemptionsWithoutChild: redemptions.filter((x) => isObject(x)
      && !children.some((c) => isObject(c) && c.id === x.childId && c.familyId === x.familyId)).length,
    sessionsWithoutFamily: db.sessions.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length,
    resetTokensWithoutFamily: db.passwordResetTokens.filter((x) => isObject(x) && !familyIds.has(x.familyId)).length
  };
  const orphanTotal = Object.values(orphans).reduce((sum, n) => sum + n, 0);
  if (orphanTotal) warnings.push(`Foram encontradas ${orphanTotal} referências órfãs ou incompatíveis com a família.`);

  const transactionReferenceDuplicates = duplicateValues(
    transactions.filter(isObject).map((row) => `${row.type}::${row.referenceId}`)
  );
  if (transactionReferenceDuplicates.length) warnings.push('Existem chaves de idempotência repetidas no razão de estrelas.');

  const duplicateEmails = duplicateValues(
    families.filter(isObject).map((row) => typeof row.email === 'string' ? row.email.trim().toLowerCase() : '')
  );
  if (duplicateEmails.length) warnings.push('Existem e-mails duplicados após normalização de maiúsculas/minúsculas.');

  const duplicateSessionTokens = duplicateValues(
    db.sessions.filter(isObject).map((row) => row.token)
  );
  if (duplicateSessionTokens.length) warnings.push('Existem tokens de sessão duplicados.');

  const duplicateResetTokens = duplicateValues(
    db.passwordResetTokens.filter(isObject).map((row) => row.tokenHash)
  );
  if (duplicateResetTokens.length) warnings.push('Existem hashes de token de recuperação duplicados.');

  const duplicateStripeEvents = duplicateValues(
    Array.isArray(db.processedStripeEventIds) ? db.processedStripeEventIds : []
  );
  if (duplicateStripeEvents.length) warnings.push('Existem IDs de eventos Stripe repetidos.');

  const duplicateCompletions = duplicateValues(
    completions.filter(isObject).map((row) => `${row.missionId}::${row.childId}::${row.dateKey}`)
  );
  if (duplicateCompletions.length) warnings.push('Existem conclusões de missão duplicadas para a mesma criança/data.');

  const invalidTransactions = transactions.filter((row) => !isObject(row)
    || !Number.isSafeInteger(row.amount) || row.amount === 0
    || typeof row.referenceId !== 'string' || !row.referenceId.length).length;
  if (invalidTransactions) warnings.push('Existem transações com valor ou referência inválida.');

  return {
    errors,
    warnings,
    counts,
    duplicateIds,
    orphans,
    transactionReferenceDuplicateCount: transactionReferenceDuplicates.length,
    invalidTransactions,
    checksumSha256: createHash('sha256').update(raw).digest('hex'),
    source: path.basename(inputPath),
    readOnly: true
  };
}

try {
  const raw = await readFile(inputPath, 'utf8');
  let db;
  try {
    db = JSON.parse(raw);
  } catch {
    console.error('ERRO: o arquivo não contém JSON válido. Nenhum dado foi alterado.');
    process.exitCode = 2;
  }
  if (db !== undefined) {
    try {
      const report = mainAudit(db, raw);
      console.log(JSON.stringify(report, null, 2));
      if (report.errors.length) process.exitCode = 2;
      else if (report.warnings.length) process.exitCode = 1;
    } catch {
      console.error('ERRO: a estrutura JSON não é um objeto de banco válido. Nenhum dado foi alterado.');
      process.exitCode = 2;
    }
  }
} catch (error) {
  const message = error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'
    ? 'Arquivo não encontrado. Informe o caminho correto; nenhum arquivo foi criado.'
    : 'Não foi possível ler o arquivo de origem. Nenhum dado foi alterado.';
  console.error(message);
  process.exitCode = 2;
}
