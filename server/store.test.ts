import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { JsonDbStore, createInitialDatabase } from './store.ts';

test('JsonDbStore initializes with empty schema when non-existent', () => {
  const store = new JsonDbStore({ persistToDisk: false });
  const data = store.read((db) => db);

  assert.deepEqual(data, createInitialDatabase());
  assert.equal(Array.isArray(data.families), true);
  assert.equal(Array.isArray(data.children), true);
  assert.equal(Array.isArray(data.missions), true);
});

test('JsonDbStore rolls back in-memory changes if transaction throws', async () => {
  const store = new JsonDbStore({ persistToDisk: false });

  await assert.rejects(async () => {
    await store.transact((db) => {
      db.families.push({
        id: 'fam-aborted',
        familyName: 'Tentativa Invalida',
        guardianName: 'Responsavel',
        email: 'teste@fam.com',
        passwordHash: 'hash',
        parentPinHash: 'pinhash',
        planTier: 'free',
        stripeSubscriptionStatus: 'inactive',
        createdAt: '2026-10-17T00:00:00Z'
      });
      throw new Error('Falha simulada no meio da transação');
    });
  }, {
    message: 'Falha simulada no meio da transação'
  });

  const families = store.read((db) => db.families);
  assert.equal(families.length, 0, 'Mutação parcial deve ter sido revertida via structuredClone');
});

test('JsonDbStore executes atomic file persistence with .bak backup and restores on corruption', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rotina-magica-test-'));
  const testDbFile = path.join(tmpDir, 'test-db.json');
  const testBakFile = path.join(tmpDir, 'test-db.json.bak');

  try {
    // 1. Instancia com persistência em arquivo de teste
    const store = new JsonDbStore({ filePath: testDbFile, persistToDisk: true });

    await store.transact((db) => {
      db.families.push({
        id: 'fam-1',
        familyName: 'Família Silva',
        guardianName: 'Ana Silva',
        email: 'ana@silva.com',
        passwordHash: 'hash',
        parentPinHash: 'pinhash',
        planTier: 'free',
        stripeSubscriptionStatus: 'inactive',
        createdAt: '2026-10-17T00:00:00Z'
      });
    });

    // Segunda transação: copia o estado com fam-1 para o .bak
    await store.transact((db) => {
      db.children.push({
        id: 'child-1',
        familyId: 'fam-1',
        name: 'Tim',
        avatarId: 'fox',
        themeColor: 'sky',
        status: 'active',
        createdAt: '2026-10-17T00:00:00Z'
      });
    });

    // Confirma que os arquivos foram criados
    assert.equal(fs.existsSync(testDbFile), true);
    assert.equal(fs.existsSync(testBakFile), true);

    const savedData = JSON.parse(fs.readFileSync(testDbFile, 'utf-8'));
    assert.equal(savedData.families.length, 1);
    assert.equal(savedData.families[0].familyName, 'Família Silva');

    // 2. Simula corrupção do arquivo principal (ex: crash de energia)
    fs.writeFileSync(testDbFile, 'CORRUPTED JSON CONTENT {[[[', 'utf-8');

    // 3. Novo store carrega e deve se recuperar do backup (.bak)
    const recoveredStore = new JsonDbStore({ filePath: testDbFile, persistToDisk: true });
    const recoveredFamilies = recoveredStore.read((db) => db.families);

    assert.equal(recoveredFamilies.length, 1);
    assert.equal(recoveredFamilies[0].familyName, 'Família Silva');
  } finally {
    // Limpeza de arquivos temporários de teste
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


test('JsonDbStore rolls back in-memory mutations when durable persistence fails', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rotina-magica-persist-failure-'));
  const testDbFile = path.join(tmpDir, 'db.json');

  try {
    const store = new JsonDbStore({ filePath: testDbFile, persistToDisk: true });
    // Make the parent path unusable only after initialization succeeded.
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.writeFileSync(tmpDir, 'now a file, not a directory', 'utf-8');
    await assert.rejects(
      store.transact((db) => {
        db.families.push({
          id: 'fam-persist-failure', familyName: 'Não persistida', guardianName: 'Teste',
          email: 'persist-failure@example.test', passwordHash: 'hash', parentPinHash: 'hash',
          planTier: 'free', stripeSubscriptionStatus: 'inactive', createdAt: '2026-10-17T00:00:00Z'
        });
      })
    );
    assert.equal(store.read((db) => db.families.length), 0, 'transação sem persistência deve ser revertida');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
