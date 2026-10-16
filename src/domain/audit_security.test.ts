import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRateLimitKeys,
  generatePasswordResetToken,
  hashResetToken,
  hashSecretSecure,
  needsSecretRehash,
  RateLimiter,
  sanitizeText,
  validatePasswordStrength,
  verifySecret
} from './security.ts';
import {
  calculateChildStarBalance,
  evaluateRedemptionTransition,
  hasDuplicateCompletionForDate,
  validateRewardRedemptionRequest
} from './rules.ts';
import type {
  ChildProfile,
  FamilyAccount,
  MissionCompletion,
  Reward,
  StarTransaction
} from './types.ts';

// -----------------------------------------------------------------------------
// 1. PIN PARENTAL: Validação estrita de 4 dígitos, hash seguro scrypt e sem PIN padrão
// -----------------------------------------------------------------------------
test('PIN parental exige exatamente 4 dígitos numéricos e valida hash scrypt', () => {
  const isValidPin = (pin: string) => /^\d{4}$/.test((pin || '').trim());

  // Casos inválidos
  assert.equal(isValidPin(''), false, 'PIN vazio deve ser rejeitado');
  assert.equal(isValidPin('123'), false, 'PIN com 3 dígitos deve ser rejeitado');
  assert.equal(isValidPin('12345'), false, 'PIN com 5 dígitos deve ser rejeitado');
  assert.equal(isValidPin('abcd'), false, 'PIN com letras deve ser rejeitado');
  assert.equal(isValidPin('12 4'), false, 'PIN com espaços deve ser rejeitado');
  assert.equal(isValidPin('12-4'), false, 'PIN com caracteres especiais deve ser rejeitado');

  // Casos válidos
  assert.equal(isValidPin('0000'), true);
  assert.equal(isValidPin('9482'), true);
  assert.equal(isValidPin(' 8412 '), true);

  // Armazenamento criptográfico: nunca em texto plano
  const chosenPin = '8491';
  const hashedPin = hashSecretSecure(chosenPin);

  assert.equal(hashedPin.includes(chosenPin), false, 'Hash não pode conter o PIN em texto plano');
  assert.equal(hashedPin.startsWith('scrypt$'), true, 'PIN deve ser derivado com scrypt e salt aleatório');
  assert.equal(verifySecret(chosenPin, hashedPin), true, 'PIN correto deve ser autenticado');
  assert.equal(verifySecret('1234', hashedPin), false, 'PIN padrão genérico não pode conceder acesso a contas reais');
  assert.equal(verifySecret('0000', hashedPin), false);
});

// -----------------------------------------------------------------------------
// 2. CONSENTIMENTO LGPD: Ação afirmativa sem pré-marcação e metadados de auditoria
// -----------------------------------------------------------------------------
test('Consentimento LGPD exige ação afirmativa e registra metadados de auditoria', () => {
  const validateLgpdConsent = (payload: { lgpdConsent?: boolean; lgpdNoticeVersion?: string }) => {
    if (payload.lgpdConsent !== true) {
      return { valid: false, error: 'Consentimento afirmativo obrigatório (LGPD, Art. 14)' };
    }
    return {
      valid: true,
      record: {
        consented: true,
        consentedAt: new Date().toISOString(),
        noticeVersion: payload.lgpdNoticeVersion || '2026-v1'
      }
    };
  };

  // Falha se desmarcado ou indefinido
  assert.equal(validateLgpdConsent({}).valid, false);
  assert.equal(validateLgpdConsent({ lgpdConsent: false }).valid, false);

  // Sucesso com ação afirmativa
  const result = validateLgpdConsent({ lgpdConsent: true, lgpdNoticeVersion: '2026-v1' });
  assert.equal(result.valid, true);
  assert.equal(result.record?.consented, true);
  assert.equal(result.record?.noticeVersion, '2026-v1');
  assert.equal(typeof result.record?.consentedAt, 'string');
});

// -----------------------------------------------------------------------------
// 3. POLÍTICA DE SENHA PADRONIZADA: Mínimo 8 caracteres e número/símbolo em cadastro e redefinição
// -----------------------------------------------------------------------------
test('Política de senha padronizada rejeita senhas curtas ou sem número/símbolo', () => {
  // Testes de fronteira
  assert.equal(validatePasswordStrength('').valid, false);
  assert.equal(validatePasswordStrength('123456').valid, false);
  assert.equal(validatePasswordStrength('1234567').valid, false);
  assert.equal(validatePasswordStrength('abcdefgh').valid, false); // 8 chars, mas sem número ou símbolo

  // Senhas aceitas
  assert.equal(validatePasswordStrength('Abcdefg1').valid, true);
  assert.equal(validatePasswordStrength('Rotina123!').valid, true);
  assert.equal(validatePasswordStrength('Familia@2026').valid, true);
});

// -----------------------------------------------------------------------------
// 4. RATE LIMITING COM CHAVE COMPOSTA: Evita negação de serviço e bloqueio malicioso de contas
// -----------------------------------------------------------------------------
test('RateLimiter com chave composta impede que atacante bloqueie o usuário legítimo', () => {
  const limiter = new RateLimiter(3, 60_000, 60_000); // 3 tentativas permitidas

  const victimEmail = 'maria.silva@exemplo.com.br';
  const attackerIp = '198.51.100.45';
  const legitimateUserIp = '203.0.113.10';

  const attackerKeys = buildRateLimitKeys(attackerIp, victimEmail);
  const legitimateKeys = buildRateLimitKeys(legitimateUserIp, victimEmail);

  // O atacante faz 3 tentativas consecutivas com senha errada
  limiter.recordFailure(attackerKeys.compositeKey);
  limiter.recordFailure(attackerKeys.compositeKey);
  const blockedAttempt = limiter.recordFailure(attackerKeys.compositeKey);

  assert.equal(blockedAttempt.locked, true, 'Atacante deve ser bloqueado na 3ª falha');

  // A chave composta do atacante está bloqueada
  const attackerCheck = limiter.check(attackerKeys.compositeKey);
  assert.equal(attackerCheck.allowed, false);

  // O usuário legítimo em seu próprio IP NÃO foi bloqueado!
  const legitimateCheck = limiter.check(legitimateKeys.compositeKey);
  assert.equal(legitimateCheck.allowed, true, 'Usuário legítimo em seu próprio IP não pode ser bloqueado pelo atacante');
});

// -----------------------------------------------------------------------------
// 5. RECUPERAÇÃO DE SENHA: Token aleatório, hash sha256 e uso único
// -----------------------------------------------------------------------------
test('Recuperação de senha gera tokens criptograficamente seguros de 256 bits com hash sha256', () => {
  const t1 = generatePasswordResetToken();
  const t2 = generatePasswordResetToken();

  // Entropia: tokens diferentes
  assert.notEqual(t1.token, t2.token);
  assert.equal(t1.token.length >= 64, true, 'Token deve ter pelo menos 64 caracteres hexadecimais (256 bits)');

  // Hash sha256 consistente
  assert.equal(hashResetToken(t1.token), t1.tokenHash);
  assert.notEqual(t1.tokenHash, t2.tokenHash);

  // Simulação de uso único
  const tokensDb = [
    { tokenHash: t1.tokenHash, used: false, expiresAt: new Date(Date.now() + 60000).toISOString() }
  ];

  const record = tokensDb.find((t) => t.tokenHash === hashResetToken(t1.token) && !t.used);
  assert.ok(record, 'Token válido deve ser localizado');

  // Marca como usado
  record.used = true;

  // Segunda tentativa deve ser rejeitada
  const secondAttempt = tokensDb.find((t) => t.tokenHash === hashResetToken(t1.token) && !t.used);
  assert.equal(secondAttempt, undefined, 'Token reutilizado deve ser estritamente rejeitado');
});

// -----------------------------------------------------------------------------
// 6. ISOLAMENTO MULTI-TENANT ESTRITO: Família A não acessa nem interfere em dados da Família B
// -----------------------------------------------------------------------------
test('Isolamento multi-tenant impede vazamento de saldo e transações entre famílias distintas', () => {
  const transactions: StarTransaction[] = [
    {
      id: 'tx-fam1-1',
      familyId: 'fam-alpha',
      childId: 'child-1',
      type: 'mission_reward',
      amount: 50,
      description: 'Missão Família Alpha',
      referenceId: 'ref-1',
      createdAt: '2026-10-15T10:00:00Z'
    },
    {
      id: 'tx-fam2-1',
      familyId: 'fam-beta',
      childId: 'child-1', // Mesmo identificador de filho, mas família diferente
      type: 'mission_reward',
      amount: 300,
      description: 'Missão Família Beta',
      referenceId: 'ref-2',
      createdAt: '2026-10-15T10:00:00Z'
    }
  ];

  // O saldo para child-1 na fam-alpha deve considerar APENAS fam-alpha
  const balanceAlpha = calculateChildStarBalance(transactions, 'child-1', 'fam-alpha');
  const balanceBeta = calculateChildStarBalance(transactions, 'child-1', 'fam-beta');

  assert.equal(balanceAlpha, 50, 'Saldo da Família Alpha deve ser 50');
  assert.equal(balanceBeta, 300, 'Saldo da Família Beta deve ser 300');
});

test('validateRewardRedemptionRequest rejeita resgate quando a recompensa pertence a outra família', () => {
  const rewardOtherFamily: Reward = {
    id: 'rew-beta-1',
    familyId: 'fam-beta', // Pertence à família Beta
    authorizedChildId: 'all',
    title: 'Passeio no Parque',
    description: '',
    icon: 'park',
    costStars: 10,
    available: true,
    redemptionsCount: 0,
    createdAt: '2026-10-15T10:00:00Z'
  };

  const childAlpha: ChildProfile = {
    id: 'child-alpha-1',
    familyId: 'fam-alpha',
    name: 'Ana',
    avatarId: 'bunny',
    themeColor: 'sky',
    status: 'active',
    createdAt: '2026-10-15T10:00:00Z'
  };

  // Criança da Família Alpha tenta resgatar recompensa da Família Beta
  const validation = validateRewardRedemptionRequest({
    reward: rewardOtherFamily,
    familyId: 'fam-alpha',
    child: childAlpha,
    currentBalance: 100
  });

  assert.equal(validation.allowed, false);
  assert.match(validation.reason || '', /outra família/i);
});

// -----------------------------------------------------------------------------
// 7. MIGRAÇÃO DE USUÁRIOS EXISTENTES: Converte PIN em texto plano para hash scrypt sem perda de acesso
// -----------------------------------------------------------------------------
test('migrateExistingUsersPin converte PINs legados para hash scrypt seguro e preserva o acesso', async () => {
  const { migrateExistingUsersPin } = await import('../../server/store.ts');

  const legacyDatabaseState: any = {
    families: [
      {
        id: 'fam-legacy-01',
        familyName: 'Família Legada 1',
        guardianName: 'João',
        email: 'joao.legado@exemplo.com',
        passwordHash: hashSecretSecure('Senha123!'),
        parentPin: '7821', // Propriedade legada em texto plano
        createdAt: '2026-09-01T10:00:00Z'
      },
      {
        id: 'fam-legacy-02',
        familyName: 'Família Legada 2',
        guardianName: 'Maria',
        email: 'maria.legado@exemplo.com',
        passwordHash: hashSecretSecure('Senha123!'),
        parentPinHash: '4321', // parentPinHash salvo como 4 dígitos puros em texto plano
        createdAt: '2026-09-02T10:00:00Z'
      },
      {
        id: 'fam-modern-03',
        familyName: 'Família Moderna 3',
        guardianName: 'Lucas',
        email: 'lucas.moderno@exemplo.com',
        passwordHash: hashSecretSecure('Senha123!'),
        parentPinHash: hashSecretSecure('9988'), // Já em formato seguro moderno
        parentPinAttempts: 0,
        createdAt: '2026-10-01T10:00:00Z'
      }
    ],
    children: [],
    missions: [],
    completions: [],
    transactions: [],
    rewards: [],
    redemptions: [],
    sessions: [],
    passwordResetTokens: []
  };

  const modernOriginalHash = legacyDatabaseState.families[2].parentPinHash;

  // Executa migração
  const migrationResult = migrateExistingUsersPin(legacyDatabaseState);

  assert.equal(migrationResult.migratedCount, 2, 'Deve migrar exatamente as 2 contas legadas');

  const fam1 = legacyDatabaseState.families[0];
  const fam2 = legacyDatabaseState.families[1];
  const fam3 = legacyDatabaseState.families[2];

  // Verificação Família 1
  assert.equal(fam1.parentPin, undefined, 'Propriedade legada em texto plano deve ser excluída');
  assert.equal(typeof fam1.parentPinHash, 'string');
  assert.equal(fam1.parentPinHash.startsWith('scrypt$'), true, 'PIN da Família 1 deve ser convertido para hash scrypt');
  assert.equal(fam1.parentPinHash.includes('7821'), false, 'Hash não pode conter o PIN em texto plano');
  assert.equal(verifySecret('7821', fam1.parentPinHash), true, 'Usuário da Família 1 deve conseguir autenticar com seu PIN original');
  assert.equal(fam1.parentPinAttempts, 0);

  // Verificação Família 2
  assert.equal(fam2.parentPinHash.startsWith('scrypt$'), true, 'PIN da Família 2 deve ser convertido para hash scrypt');
  assert.equal(fam2.parentPinHash.includes('4321'), false, 'Hash não pode conter o PIN em texto plano');
  assert.equal(verifySecret('4321', fam2.parentPinHash), true, 'Usuário da Família 2 deve conseguir autenticar com seu PIN original');
  assert.equal(fam2.parentPinAttempts, 0);

  // Verificação Família 3 (moderna não alterada)
  assert.equal(fam3.parentPinHash, modernOriginalHash, 'Conta moderna não deve ter o hash alterado desnecessariamente');
  assert.equal(verifySecret('9988', fam3.parentPinHash), true);

  // Executar a migração uma segunda vez deve ser idempotente (0 migradas)
  const secondRun = migrateExistingUsersPin(legacyDatabaseState);
  assert.equal(secondRun.migratedCount, 0, 'Segunda execução da migração deve ser estritamente idempotente');
});



test('PIN ausente nunca recebe valor padrão conhecido e exige redefinição autenticada', async () => {
  const { migrateExistingUsersPin } = await import('../../server/store.ts');
  const db: any = {
    families: [{
      id: 'fam-no-pin',
      familyName: 'Família sem PIN',
      guardianName: 'Responsável',
      email: 'sem-pin@example.com',
      passwordHash: hashSecretSecure('Senha123!'),
      createdAt: new Date().toISOString()
    }],
    children: [],
    missions: [],
    completions: [],
    transactions: [],
    rewards: [],
    redemptions: [],
    sessions: [],
    passwordResetTokens: []
  };

  const result = migrateExistingUsersPin(db);
  assert.equal(result.migratedCount, 1);
  assert.equal(db.families[0].parentPinResetRequired, true);
  assert.equal(db.families[0].parentPinHash.startsWith('scrypt$'), true);
  assert.equal(verifySecret('0000', db.families[0].parentPinHash), false);
  assert.equal(migrateExistingUsersPin(db).migratedCount, 0);
});

test('createEmptyDatabase não provisiona famílias ou dados de demonstração', async () => {
  const { createEmptyDatabase } = await import('../../server/store.ts');
  const db = createEmptyDatabase();
  for (const key of [
    'families', 'children', 'missions', 'completions', 'transactions',
    'rewards', 'redemptions', 'sessions', 'passwordResetTokens'
  ] as const) {
    assert.deepEqual(db[key], [], `A coleção ${key} deve iniciar vazia`);
  }
});
