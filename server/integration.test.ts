import fs from 'node:fs';
import path from 'node:path';
import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { app } from '../server.ts';
import { dbStore } from './store.ts';
import { validatePersistenceEnvironment } from './supabase-client.ts';

describe('Rotina Mágica — Testes de Integração Full Stack e Segurança de API', () => {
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

  test('GET /health e GET /api/health retornam HTTP 200 com status operacional', async () => {
    for (const endpoint of ['/health', '/api/health']) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.status, 'ok');
      assert.ok(typeof data.uptime === 'number');
      assert.ok(typeof data.timestamp === 'string');
    }
  });

  test('GET /api/region retorna localização, moeda suportada e idioma recomendado', async () => {
    const res = await fetch(`${baseUrl}/api/region`, {
      headers: { 'Accept-Language': 'pt-BR,pt;q=0.9' }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(typeof data.country === 'string');
    assert.ok(['BR', 'US', 'EU', 'GLOBAL'].includes(data.commercialRegion));
    assert.ok(['BRL', 'USD', 'EUR'].includes(data.currency));
    assert.ok(['pt-BR', 'en-US'].includes(data.recommendedLanguage));
  });

  test('POST /api/auth/register valida campos obrigatórios, LGPD e rejeita senhas fracas', async () => {
    // 1. Rejeição de senha fraca
    const weakRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Silva',
        guardianName: 'Carlos',
        email: 'carlos@example.com',
        password: '123',
        parentPin: '1234',
        lgpdConsent: true
      })
    });
    assert.equal(weakRes.status, 400);
    const weakData = await weakRes.json();
    assert.match(weakData.error, /8 caracteres/);

    // 2. Rejeição de PIN inválido
    const badPinRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Silva',
        guardianName: 'Carlos',
        email: 'carlos2@example.com',
        password: 'SenhaForte123!',
        parentPin: 'abc',
        lgpdConsent: true
      })
    });
    assert.equal(badPinRes.status, 400);
    const badPinData = await badPinRes.json();
    assert.match(badPinData.error, /PIN parental/i);

    // 3. Rejeição de ausência de consentimento LGPD
    const lgpdRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Silva',
        guardianName: 'Carlos',
        email: 'carlos3@example.com',
        password: 'SenhaForte123!',
        parentPin: '1234',
        lgpdConsent: false
      })
    });
    assert.equal(lgpdRes.status, 400);
    const lgpdData = await lgpdRes.json();
    assert.match(lgpdData.error, /LGPD/i);
  });

  test('Fluxo completo de autenticação: Cadastro, Login, Sessão e Logout', async () => {
    const testEmail = `teste-${Date.now()}@exemplo.com`;
    const testPassword = 'MinhaSenhaSegura99!';

    // 1. Cadastro com sucesso
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Integração',
        guardianName: 'Mariana',
        email: testEmail,
        password: testPassword,
        parentPin: '1234',
        lgpdConsent: true
      })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token, 'Deve retornar token de autenticação');
    assert.equal(regData.snapshot.family.email, testEmail);
    // Garante que hashes e segredos NUNCA vazam no snapshot da família
    assert.equal(regData.snapshot.family.passwordHash, undefined);
    assert.equal(regData.snapshot.family.parentPinHash, undefined);
    assert.equal(regData.snapshot.family.parentPinSalt, undefined);

    const initialToken = regData.token;

    // 2. Verificação de sessão ativa via snapshot
    const meRes = await fetch(`${baseUrl}/api/family/snapshot`, {
      headers: { 'Authorization': `Bearer ${initialToken}` }
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.snapshot.family.email, testEmail);

    // 3. Logout
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${initialToken}` }
    });
    assert.equal(logoutRes.status, 200);

    // 4. Token desativado após logout
    const revokedRes = await fetch(`${baseUrl}/api/family/snapshot`, {
      headers: { 'Authorization': `Bearer ${initialToken}` }
    });
    assert.equal(revokedRes.status, 401);

    // 5. Novo login com credenciais válidas
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: testPassword
      })
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.ok(loginData.token);
    assert.notEqual(loginData.token, initialToken);
  });

  test('Proteção contra IDOR: Família A não tem permissão para manipular dados da Família B', async () => {
    // Cria Família A
    const regARes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família A',
        guardianName: 'Alice',
        email: `alice-${Date.now()}@exemplo.com`,
        password: 'SenhaForte123!',
        parentPin: '1234',
        lgpdConsent: true
      })
    });
    const tokenA = (await regARes.json()).token;

    // Cria Família B (já inclui 1 criança criada no cadastro)
    const regBRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família B',
        guardianName: 'Bob',
        email: `bob-${Date.now()}@exemplo.com`,
        password: 'SenhaForte123!',
        parentPin: '5678',
        lgpdConsent: true
      })
    });
    const { token: tokenB, snapshot: snapshotB } = await regBRes.json();
    const childB = snapshotB.children[0];
    assert.ok(childB, 'Criança da Família B deve existir após o cadastro');

    // Família A tenta deletar a criança da Família B
    const idorDeleteRes = await fetch(`${baseUrl}/api/children/${childB.id}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${tokenA}`,
        'x-parent-pin': '1234'
      }
    });
    assert.equal(idorDeleteRes.status, 400);
    const idorDeleteData = await idorDeleteRes.json();
    assert.match(idorDeleteData.error, /não encontrado/i);

    // Família A tenta adicionar missão para a criança da Família B
    const idorMissionRes = await fetch(`${baseUrl}/api/missions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tokenA}`,
        'x-parent-pin': '1234'
      },
      body: JSON.stringify({
        title: 'Missão Infiltrada',
        description: 'Não deveria funcionar',
        childId: childB.id,
        starsReward: 5,
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        category: 'Higiene',
        frequency: 'daily'
      })
    });
    assert.equal(idorMissionRes.status, 400);
    const idorMissionData = await idorMissionRes.json();
    assert.match(idorMissionData.error, /Perfil infantil inválido para esta família/i);
  });

  test('Segurança do PIN parental: exige 4 dígitos estritos e bloqueia por força bruta (5 tentativas)', async () => {
    // Cadastra família para teste de PIN
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família PIN Teste',
        guardianName: 'Guardiao',
        email: `pin-${Date.now()}@exemplo.com`,
        password: 'SenhaForte123!',
        parentPin: '4321',
        lgpdConsent: true
      })
    });
    const token = (await regRes.json()).token;

    // 1. Rejeita PIN de formato inválido (não numérico ou tamanho errado)
    const invalidPinRes = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ pin: '12a' })
    });
    assert.equal(invalidPinRes.status, 400);

    // 2. Força bruta: envia 4 tentativas incorretas (retornam 403)
    for (let i = 0; i < 4; i++) {
      const wrongPinRes = await fetch(`${baseUrl}/api/auth/verify-pin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ pin: '0000' })
      });
      assert.equal(wrongPinRes.status, 403);
    }

    // 3. A 5ª tentativa incorreta atinge o limite e bloqueia (retorna 429)
    const fifthAttemptRes = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ pin: '0000' })
    });
    assert.equal(fifthAttemptRes.status, 429);
    const lockedData = await fifthAttemptRes.json();
    assert.match(lockedData.error, /Bloqueado por 60 segundos/i);

    // 4. Nova tentativa mesmo com PIN correto enquanto bloqueado permanece em 429
    const stillLockedRes = await fetch(`${baseUrl}/api/auth/verify-pin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ pin: '4321' })
    });
    assert.equal(stillLockedRes.status, 429);
  });

  test('Recuperação de senha: responde genericamente e oculta tokens em modo seguro', async () => {
    // 1. E-mail inexistente recebe resposta genérica com status 200
    const resExisting = await fetch(`${baseUrl}/api/auth/request-password-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'usuario-inexistente@exemplo.com' })
    });
    assert.equal(resExisting.status, 200);
    const dataExisting = await resExisting.json();
    assert.equal(dataExisting.ok, true);
    assert.match(dataExisting.message, /instruções seguras/i);

    // 2. E-mail com sintaxe inválida recebe exatamente a mesma resposta genérica
    const resInvalid = await fetch(`${baseUrl}/api/auth/request-password-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nao-e-um-email' })
    });
    assert.equal(resInvalid.status, 200);
    const dataInvalid = await resInvalid.json();
    assert.equal(dataInvalid.ok, true);
    assert.equal(dataInvalid.message, dataExisting.message);
  });

  test('POST /api/billing/checkout-session orienta variáveis faltantes com segurança', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        familyName: 'Família Cobrança',
        guardianName: 'Ana',
        email: `billing-${Date.now()}@exemplo.com`,
        password: 'SenhaForte123!',
        parentPin: '1234',
        lgpdConsent: true
      })
    });
    const token = (await regRes.json()).token;

    // Garante que credenciais reais não estão presentes no ambiente do teste
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;

    const checkoutRes = await fetch(`${baseUrl}/api/billing/checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ cycle: 'yearly', currency: 'BRL' })
    });

    assert.equal(checkoutRes.status, 200);
    const checkoutData = await checkoutRes.json();
    assert.equal(checkoutData.configured, false);
    assert.ok(Array.isArray(checkoutData.missingEnvVars));
    assert.ok(checkoutData.missingEnvVars.includes('STRIPE_SECRET_KEY'));
  });

  test('POST /api/billing/webhook valida HMAC-SHA256 e rejeita payloads forjados', async () => {
    const fakeSecret = 'whsec_test_secret_for_integration_testing_12345';
    process.env.STRIPE_WEBHOOK_SECRET = fakeSecret;

    const payload = JSON.stringify({
      id: `evt_test_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          client_reference_id: 'fam-non-existent',
          customer: 'cus_integration_123'
        }
      }
    });

    // 1. Assinatura inválida é rejeitada
    const badRes = await fetch(`${baseUrl}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': 't=1234567890,v1=bad_signature_hash'
      },
      body: payload
    });
    assert.equal(badRes.status, 400);

    // 2. Assinatura válida é calculada com HMAC-SHA256
    const now = Math.floor(Date.now() / 1000);
    const signedPayload = `${now}.${payload}`;
    const validHmac = crypto.createHmac('sha256', fakeSecret).update(signedPayload, 'utf8').digest('hex');
    const validHeader = `t=${now},v1=${validHmac}`;

    const goodRes = await fetch(`${baseUrl}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': validHeader
      },
      body: payload
    });
    assert.equal(goodRes.status, 200);
    const goodData = await goodRes.json();
    assert.equal(goodData.received, true);
  });

  test('validatePersistenceEnvironment bloqueia produção sem adapter Supabase mesmo com credenciais', () => {
    // 1. Em desenvolvimento sem Supabase: entra em modo local_dev sem travar
    process.env.NODE_ENV = 'development';
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const devCheck = validatePersistenceEnvironment();
    assert.equal(devCheck.valid, true);
    assert.equal(devCheck.mode, 'local_dev');

    // 2. Em produção sem Supabase: DEVE rejeitar com erro crítico (impede Cloud Run efêmero)
    process.env.NODE_ENV = 'production';
    const prodCheck = validatePersistenceEnvironment();
    assert.equal(prodCheck.valid, false);
    assert.match(prodCheck.error || '', /CRÍTICO.*SUPABASE_URL/i);

    // 3. Credenciais presentes não liberam produção enquanto JsonDbStore não usa Supabase.
    process.env.SUPABASE_URL = 'https://lfpydxnxlwkwhdjucgoo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'valid_test_service_role_key_with_sufficient_length_123';
    const prodValidCheck = validatePersistenceEnvironment();
    assert.equal(prodValidCheck.valid, false);
    assert.equal(prodValidCheck.mode, 'supabase');
    assert.match(prodValidCheck.error || '', /adaptador Supabase não habilitado/i);

    // 4. A opção explícita reconhece o adaptador versionado, mas o startup ainda
    // precisa carregar a linha remota antes de aceitar requisições.
    process.env.ROTINA_MAGICA_PERSISTENCE_ADAPTER = 'supabase-jsonb-v1';
    const optedInCheck = validatePersistenceEnvironment();
    assert.equal(optedInCheck.valid, true);
    assert.equal(optedInCheck.mode, 'supabase');
    delete process.env.ROTINA_MAGICA_PERSISTENCE_ADAPTER;
  });
});
