import fs from 'node:fs';
import path from 'node:path';
import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { app } from '../server.ts';
import { dbStore } from './store.ts';
import { LUMI_SHOP_ITEMS, DEFAULT_LUMI_CUSTOMIZATION, getLumiItemById } from '../src/domain/lumiShop.ts';
import { ROUTINE_TEMPLATE_PACKS, REWARD_TEMPLATES } from '../src/domain/templates.ts';
import { calculateChildStarBalance } from '../src/domain/rules.ts';

describe('Rotina Mágica — Loja da Lumi, Cenários e Modelos de Rotina & Recompensas', () => {
  let server: http.Server;
  let baseUrl: string;
  let originalSnapshot: any;
  let originalFileBytes: Buffer | null = null;
  const dbFilePath = path.join(process.cwd(), 'data', 'rotina-magica-db.json');
  const originalEnv = { ...process.env };

  before(async () => {
    originalSnapshot = dbStore.getSnapshot();
    if (fs.existsSync(dbFilePath)) {
      originalFileBytes = fs.readFileSync(dbFilePath);
    }

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (originalFileBytes) {
      fs.writeFileSync(dbFilePath, originalFileBytes);
    }
    dbStore.resetForTesting(originalSnapshot);
    process.env = originalEnv;
  });

  test('Lumi Shop Catalog: todos os itens têm identificadores válidos, categorias e preços em estrelas', () => {
    assert.ok(LUMI_SHOP_ITEMS.length >= 10, 'Deve haver pelo menos 10 itens na loja');
    for (const item of LUMI_SHOP_ITEMS) {
      assert.ok(item.id, 'Item deve ter ID');
      assert.ok(item.name && item.nameEn, 'Item deve ter nomes traduzidos');
      assert.ok(item.costStars >= 0, 'Custo deve ser zero ou maior');
      assert.ok(['head', 'face', 'neck', 'hand', 'scenery'].includes(item.category), 'Categoria válida');
    }

    // Default customization
    assert.equal(DEFAULT_LUMI_CUSTOMIZATION.equippedScenery, 'cozy_room');
    assert.ok(Array.isArray(DEFAULT_LUMI_CUSTOMIZATION.unlockedItems));
    assert.ok(DEFAULT_LUMI_CUSTOMIZATION.unlockedItems.includes('cozy_room'));
    assert.ok(getLumiItemById('cozy_room'));
  });

  test('Templates Catalog: pacotes contêm missões com regras consistentes e separação free/premium', () => {
    assert.ok(ROUTINE_TEMPLATE_PACKS.length >= 4, 'Deve conter pelo menos 4 pacotes de rotina');
    const freePacks = ROUTINE_TEMPLATE_PACKS.filter((p) => !p.isPremiumOnly);
    const premiumPacks = ROUTINE_TEMPLATE_PACKS.filter((p) => p.isPremiumOnly);

    assert.ok(freePacks.length >= 1, 'Deve haver ao menos 1 pacote gratuito');
    assert.ok(premiumPacks.length >= 2, 'Deve haver pacotes no plano premium');

    for (const pack of ROUTINE_TEMPLATE_PACKS) {
      assert.ok(pack.missions.length > 0, 'Pacote deve conter missões');
      for (const m of pack.missions) {
        assert.ok(m.title, 'Missão deve ter título');
        assert.ok(m.starsReward > 0 && m.starsReward <= 20, 'Estrelas balanceadas');
        assert.ok(m.daysOfWeek.length > 0, 'Dias da semana preenchidos');
      }
    }

    assert.ok(REWARD_TEMPLATES.length >= 6, 'Deve haver catálogo de recompensas sugeridas');
  });

  test('Fluxo completo: Compra de item na Loja da Lumi e personalização', async () => {
    // 1. Criar família de teste
    const authRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Lumi Teste',
        guardianName: 'Responsável Teste',
        email: `lumi-test-${Date.now()}@exemplo.com`,
        password: 'SenhaForte123!',
        childName: 'Pipoca',
        childAge: 7,
        childAvatar: 'fox',
        parentPin: '1234',
        lgpdConsent: true
      })
    });
    assert.equal(authRes.status, 201);
    const authData = await authRes.json();
    const token = authData.token;
    const childId = authData.snapshot.children[0].id;
    const familyId = authData.snapshot.family.id;

    // Verificar saldo inicial (10 estrelas de boas-vindas)
    const initialBalance = calculateChildStarBalance(authData.snapshot.transactions, childId, familyId);
    assert.equal(initialBalance, 10);

    // 2. Tentar comprar item mais caro que o saldo (ex: magic_cape que custa 25 estrelas)
    const buyFailRes = await fetch(`${baseUrl}/api/children/${childId}/lumi-shop/buy`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ itemId: 'magic_cape' })
    });
    assert.equal(buyFailRes.status, 400);
    const buyFailData = await buyFailRes.json();
    assert.ok(buyFailData.error.toLowerCase().includes('estrelas') || buyFailData.error.toLowerCase().includes('saldo'));

    // 3. Comprar item acessível (ex: party_hat por 8 estrelas)
    const buyOkRes = await fetch(`${baseUrl}/api/children/${childId}/lumi-shop/buy`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ itemId: 'party_hat' })
    });
    assert.equal(buyOkRes.status, 200);
    const buyOkData = await buyOkRes.json();
    assert.ok(buyOkData.snapshot);
    const updatedChild = buyOkData.snapshot.children.find((c: any) => c.id === childId);
    assert.ok(updatedChild.lumiCustomization.unlockedItems.includes('party_hat'));

    // Saldo agora deve ser 10 - 8 = 2
    const postBuyBalance = calculateChildStarBalance(buyOkData.snapshot.transactions, childId, familyId);
    assert.equal(postBuyBalance, 2);

    // 4. Equipar o chapéu de festa
    const equipRes = await fetch(`${baseUrl}/api/children/${childId}/lumi-customization`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ equippedHead: 'party_hat' })
    });
    assert.equal(equipRes.status, 200);
    const equipData = await equipRes.json();
    const equippedChild = equipData.snapshot.children.find((c: any) => c.id === childId);
    assert.equal(equippedChild.lumiCustomization.equippedHead, 'party_hat');
  });

  test('Fluxo de Modelos: importação de rotina gratuita e bloqueio de premium no plano free', async () => {
    // 1. Criar família free
    const authRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Templates Teste',
        guardianName: 'Mãe Teste',
        email: `templates-test-${Date.now()}@exemplo.com`,
        password: 'SenhaForte123!',
        childName: 'Dudu',
        childAge: 6,
        childAvatar: 'bear',
        parentPin: '4321',
        lgpdConsent: true
      })
    });
    assert.equal(authRes.status, 201);
    const { token, snapshot } = await authRes.json();
    const childId = snapshot.children[0].id;

    // 2. Importar pacote gratuito (pack_morning_zen) com PIN parental
    const applyFreeRes = await fetch(`${baseUrl}/api/templates/apply-routine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Parent-PIN': '4321'
      },
      body: JSON.stringify({
        packId: 'pack_morning_zen',
        targetChildId: childId
      })
    });
    assert.equal(applyFreeRes.status, 201);
    const applyFreeData = await applyFreeRes.json();
    assert.ok(applyFreeData.snapshot.missions.length >= 3);

    // 3. Tentar importar pacote premium sem assinatura (deve ser rejeitado)
    const applyPremRes = await fetch(`${baseUrl}/api/templates/apply-routine`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Parent-PIN': '4321'
      },
      body: JSON.stringify({
        packId: 'pack_study_focus',
        targetChildId: childId
      })
    });
    assert.equal(applyPremRes.status, 403);
    const applyPremData = await applyPremRes.json();
    assert.ok(applyPremData.error.includes('Premium'));

    // 4. Importar uma recompensa pronta com PIN parental
    const applyRewardRes = await fetch(`${baseUrl}/api/templates/apply-reward`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Parent-PIN': '4321'
      },
      body: JSON.stringify({
        templateId: 'rew_tpl_movie_night',
        targetChildId: childId
      })
    });
    assert.equal(applyRewardRes.status, 201);
    const applyRewardData = await applyRewardRes.json();
    assert.ok(applyRewardData.snapshot.rewards.some((r: any) => r.title.includes('Filme')));
  });
});
