import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { dbStore, SupabaseSnapshotStore } from './server/store.ts';
import { handleGetRegion } from './server/region.ts';
import {
  createStripeCheckoutSession,
  getPriceEnvKey,
  getResolvedPriceId,
  verifyStripeSignature,
  processStripeWebhookEvent,
  isStripeConfigured as isStripeBillingConfigured
} from './server/stripe-billing.ts';
import { validatePersistenceEnvironment } from './server/supabase-client.ts';
import { isTransactionalEmailConfigured, sendTransactionalEmail } from './server/email.ts';
import {
  MISSION_CATEGORIES,
  PLAN_CONFIGS
} from './src/domain/types.ts';
import type {
  AvatarId,
  ChildProfile,
  DayOfWeek,
  FamilySnapshot,
  LumiAccessoryId,
  LumiCustomization,
  LumiSceneryId,
  Mission,
  MissionCategory,
  MissionCompletion,
  MissionFrequency,
  RedemptionStatus,
  Reward,
  RewardRedemption,
  StarTransaction,
  SupportedCurrency,
  ThemeColor
} from './src/domain/types.ts';
import { LUMI_SHOP_ITEMS, DEFAULT_LUMI_CUSTOMIZATION } from './src/domain/lumiShop.ts';
import { ROUTINE_TEMPLATE_PACKS, REWARD_TEMPLATES } from './src/domain/templates.ts';
import {
  calculateChildStarBalance,
  canActivateChildProfile,
  canActivateMission,
  evaluateRedemptionTransition,
  hasDuplicateCompletionForDate,
  hasStarRewardForCompletion,
  validateCompletionDateKey,
  validateDaysOfWeek,
  validateManualStarAdjustment,
  validateProfilePhoto,
  validateRewardRedemptionRequest
} from './src/domain/rules.ts';
import {
  buildRateLimitKeys,
  generatePasswordResetToken,
  hashResetToken,
  hashSecretSecure,
  needsSecretRehash,
  RateLimiter,
  sanitizeText,
  validateEmail,
  validatePasswordStrength,
  verifySecret
} from './src/domain/security.ts';

export const app = express();
app.disable('x-powered-by');

// CORS mínimo para o APK Capacitor e origens explicitamente autorizadas.
const configuredCorsOrigins = (process.env.CORS_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean);
const allowedCorsOrigins = new Set(['https://localhost', 'capacitor://localhost', 'http://localhost', ...configuredCorsOrigins]);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedCorsOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Parent-Pin, Idempotency-Key');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(origin && allowedCorsOrigins.has(origin) ? 204 : 403).end();
    return;
  }
  next();
});

// Cabeçalhos defensivos. HSTS só é emitido em produção, onde HTTPS deve estar configurado no proxy.
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  }
  next();
});

// Rate Limiters para endpoints sensíveis de autenticação, cadastro e recuperação
export const loginRateLimiter = new RateLimiter(5, 60_000, 60_000);
export const ipRateLimiter = new RateLimiter(25, 60_000, 120_000);
export const resetRateLimiter = new RateLimiter(5, 60_000, 120_000);

// Captura de rawBody para validação criptográfica de webhooks assinados do Stripe
app.use(
  express.json({
    limit: '1mb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    }
  })
);

// Endpoints de health check para Google Cloud Run / Google AI Studio / orquestradores
app.get(['/health', '/api/health'], (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

interface AuthenticatedRequest extends Request {
  familyId?: string;
  sessionToken?: string;
  guardianVerified?: boolean;
  rawBody?: Buffer;
}

const GUARDIAN_SESSION_TTL_MS = 1000 * 60 * 60 * 2; // 2 horas de elevação parental ativa

function getClientIp(req: Request): string {
  // X-Forwarded-For só é confiável quando a implantação declara explicitamente um proxy confiável.
  // Sem essa opção, clientes não conseguem falsificar o IP usado pelos limitadores de tentativas.
  const forwardedFor = process.env.TRUST_PROXY === 'true'
    ? req.headers['x-forwarded-for']
    : undefined;
  const forwardedIp = typeof forwardedFor === 'string'
    ? forwardedFor.split(',')[0]?.trim()
    : undefined;
  return forwardedIp || req.socket.remoteAddress || '127.0.0.1';
}

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildFamilySnapshot(familyId: string): FamilySnapshot | null {
  return dbStore.read((db) => {
    const family = db.families.find((f) => f.id === familyId);
    if (!family) return null;

    const {
      passwordHash: _pw,
      parentPinHash: _pin,
      parentPinSalt: _salt,
      ...safeFamily
    } = family;
    const planConfig = PLAN_CONFIGS[family.planTier] || PLAN_CONFIGS.free;

    return {
      family: safeFamily,
      planConfig,
      stripeConfigured: isStripeBillingConfigured(),
      children: db.children.filter((c) => c.familyId === familyId),
      missions: db.missions.filter((m) => m.familyId === familyId),
      completions: db.completions.filter((c) => c.familyId === familyId),
      transactions: db.transactions
        .filter((t) => t.familyId === familyId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      rewards: db.rewards.filter((r) => r.familyId === familyId),
      redemptions: db.redemptions
        .filter((r) => r.familyId === familyId)
        .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    };
  });
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão expirada ou não autenticada. Faça login novamente.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const now = new Date();
  const session = dbStore.read((db) =>
    db.sessions.find((s) => s.token === token && new Date(s.expiresAt) > now)
  );

  if (!session) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }

  req.familyId = session.familyId;
  req.sessionToken = session.token;
  req.guardianVerified = Boolean(
    session.guardianVerifiedUntil && new Date(session.guardianVerifiedUntil) > now
  );
  next();
}

/**
 * Garante que a operação é exclusiva do responsável (PIN verificado na sessão ou cabeçalho X-Parent-Pin válido)
 */
async function requireGuardian(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (req.guardianVerified) {
    next();
    return;
  }

  // Permite envio explícito do cabeçalho X-Parent-Pin caso a sessão ainda não esteja elevada
  const headerPin = req.headers['x-parent-pin'];
  const pinCandidate = typeof headerPin === 'string' ? headerPin.trim() : '';

  if (/^\d{4}$/.test(pinCandidate) && req.familyId && req.sessionToken) {
    try {
      const outcome = await dbStore.transact((db) => {
        const fam = db.families.find((f) => f.id === req.familyId);
        if (!fam) return { ok: false as const, error: 'Família não encontrada.' };

        const now = Date.now();
        if (fam.parentPinLockedUntil && new Date(fam.parentPinLockedUntil).getTime() > now) {
          const remainingSeconds = Math.ceil((new Date(fam.parentPinLockedUntil).getTime() - now) / 1000);
          return { ok: false as const, error: 'PIN parental bloqueado temporariamente. Aguarde ' + remainingSeconds + ' segundo(s).' };
        }

        if (!verifySecret(pinCandidate, fam.parentPinHash)) {
          // Do not throw here: failed PIN attempts must persist to disk.
          const attempts = (fam.parentPinAttempts || 0) + 1;
          if (attempts >= 5) {
            fam.parentPinLockedUntil = new Date(now + 60_000).toISOString();
            fam.parentPinAttempts = 0;
            return { ok: false as const, error: 'PIN parental inválido. Limite atingido; bloqueado por 60 segundos.' };
          }
          fam.parentPinAttempts = attempts;
          return { ok: false as const, error: 'PIN parental inválido. Tentativa ' + attempts + ' de 5.' };
        }

        const sess = db.sessions.find((s) => s.token === req.sessionToken && s.familyId === req.familyId);
        if (!sess) return { ok: false as const, error: 'Sessão expirada. Entre novamente.' };

        fam.parentPinAttempts = 0;
        fam.parentPinLockedUntil = undefined;
        sess.guardianVerifiedUntil = new Date(now + GUARDIAN_SESSION_TTL_MS).toISOString();
        return { ok: true as const };
      });
      if (!outcome.ok) {
        res.status(outcome.error.startsWith('Sessão expirada') ? 401 : 403).json({
          error: outcome.error,
          ...(outcome.error.startsWith('PIN parental') ? { code: 'PIN_REQUIRED' } : {})
        });
        return;
      }
      req.guardianVerified = true;
      next();
      return;
    } catch (err) {
      res.status(403).json({
        error: err instanceof Error ? err.message : 'Verificação de PIN parental necessária.',
        code: 'PIN_REQUIRED'
      });
      return;
    }
  }

  res.status(403).json({
    error: 'Esta operação exige autorização do responsável (PIN parental).',
    code: 'PIN_REQUIRED'
  });
}

// ============================================================================
// 4.1. AUTENTICAÇÃO, SESSÃO E RECUPERAÇÃO DE SENHA COM SALT ALEATÓRIO
// ============================================================================

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const clientIp = getClientIp(req);
    const ipCheck = ipRateLimiter.check(`ip:${clientIp}`);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Muitas requisições a partir deste endereço IP. Aguarde ${ipCheck.retryAfterSeconds} segundos.`
      });
      return;
    }

    const {
      familyName,
      guardianName,
      childName,
      email,
      password,
      parentPin,
      lgpdConsent,
      lgpdNoticeVersion
    } = req.body as Record<string, any>;

    const safeFamilyName = sanitizeText(familyName || '', 100);
    const safeGuardianName = sanitizeText(guardianName || '', 100);

    if (!safeFamilyName || safeFamilyName.length < 2) {
      res.status(400).json({ error: 'Informe o nome da família (mínimo de 2 caracteres).' });
      return;
    }
    if (!safeGuardianName || safeGuardianName.length < 2) {
      res.status(400).json({ error: 'Informe o nome do responsável.' });
      return;
    }

    const emailCheck = validateEmail(email || '');
    if (!emailCheck.valid) {
      res.status(400).json({ error: emailCheck.reason });
      return;
    }
    const cleanEmail = emailCheck.normalized;

    const pwdStrength = validatePasswordStrength(password);
    if (!pwdStrength.valid) {
      res.status(400).json({ error: pwdStrength.reason });
      return;
    }

    const pin = typeof parentPin === 'string' ? parentPin.trim() : '';
    if (!/^\d{4}$/.test(pin)) {
      res.status(400).json({ error: 'O PIN parental deve ser definido pelo responsável e conter exatamente 4 dígitos numéricos.' });
      return;
    }

    if (lgpdConsent !== true) {
      res.status(400).json({
        error: 'É obrigatório o consentimento expresso e afirmativo do responsável legal para tratamento dos dados da rotina infantil (LGPD, Art. 14).'
      });
      return;
    }

    const result = await dbStore.transact((db) => {
      if (db.families.some((f) => f.email.toLowerCase() === cleanEmail)) {
        throw new Error('Já existe uma conta cadastrada com este e-mail.');
      }

      const familyId = `fam-${crypto.randomUUID().slice(0, 8)}`;
      const now = new Date().toISOString();

      db.families.push({
        id: familyId,
        familyName: safeFamilyName,
        guardianName: safeGuardianName,
        email: cleanEmail,
        passwordHash: hashSecretSecure(password),
        parentPinHash: hashSecretSecure(pin),
        parentPinAttempts: 0,
        planTier: 'free',
        stripeSubscriptionStatus: 'inactive',
        lgpdConsent: {
          consented: true,
          consentedAt: now,
          noticeVersion: typeof lgpdNoticeVersion === 'string' ? sanitizeText(lgpdNoticeVersion, 30) : '2026-v1'
        },
        createdAt: now
      });

      const childId = `child-${crypto.randomUUID().slice(0, 8)}`;
      const rawChildName = typeof childName === 'string' && childName.trim().length > 0
        ? childName.trim()
        : 'Meu Pequeno Campeão';
      const safeChildName = sanitizeText(rawChildName, 50) || 'Meu Pequeno Campeão';

      db.children.push({
        id: childId,
        familyId,
        name: safeChildName,
        birthDate: '2019-01-01',
        avatarId: 'fox',
        themeColor: 'amber',
        status: 'active',
        createdAt: now
      });

      db.missions.push(
        {
          id: `mis-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: 'all',
          title: 'Escovar os dentes pela manhã e à noite',
          description: 'Cuidar do sorriso com carinho e escovação caprichada!',
          category: 'Higiene',
          icon: 'sparkles',
          starsReward: 5,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          frequency: 'daily',
          requiresApproval: true,
          status: 'active',
          createdAt: now
        },
        {
          id: `mis-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: 'all',
          title: 'Arrumar a cama e guardar os brinquedos',
          description: 'Deixar o quarto arrumadinho para o dia!',
          category: 'Organização',
          icon: 'box',
          starsReward: 5,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          frequency: 'daily',
          requiresApproval: true,
          status: 'active',
          createdAt: now
        },
        {
          id: `mis-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: 'all',
          title: 'Momento de leitura ou dever de casa',
          description: 'Ler uma historinha ou praticar tarefas escolares com foco!',
          category: 'Estudos',
          icon: 'book',
          starsReward: 10,
          daysOfWeek: [1, 2, 3, 4, 5],
          frequency: 'daily',
          requiresApproval: true,
          status: 'active',
          createdAt: now
        }
      );

      db.rewards.push(
        {
          id: `rew-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          authorizedChildId: 'all',
          title: 'Sessão de Cinema em Família com Pipoca',
          description: 'Escolher o filme da noite e curtir juntos com muita pipoca quentinha!',
          costStars: 30,
          icon: 'tv',
          available: true,
          redemptionsCount: 0,
          createdAt: now
        },
        {
          id: `rew-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          authorizedChildId: 'all',
          title: 'Passeio no Parque ou Pracinha Favorita',
          description: 'Uma tarde especial ao ar livre para correr e brincar bastante!',
          costStars: 50,
          icon: 'bike',
          available: true,
          redemptionsCount: 0,
          createdAt: now
        }
      );

      db.transactions.push({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        childId,
        type: 'manual_adjustment',
        amount: 10,
        description: 'Estrelas mágicas de boas-vindas à Rotina Mágica!',
        referenceId: 'welcome-seed',
        createdAt: now
      });

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
      db.sessions.push({ token, familyId, expiresAt });

      return { token, familyId };
    });

    const snapshot = buildFamilySnapshot(result.familyId);
    res.status(201).json({ token: result.token, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao criar conta familiar.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as Record<string, string>;
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
      res.status(400).json({ error: 'Preencha seu e-mail e senha para entrar.' });
      return;
    }

    const clientIp = getClientIp(req);
    const { compositeKey, ipKey } = buildRateLimitKeys(clientIp, cleanEmail);

    const compositeCheck = loginRateLimiter.check(compositeKey);
    if (!compositeCheck.allowed) {
      res.status(429).json({
        error: `Muitas tentativas incorretas para esta conta a partir do seu dispositivo. Por segurança, aguarde ${compositeCheck.retryAfterSeconds} segundos antes de tentar novamente.`
      });
      return;
    }

    const ipCheck = ipRateLimiter.check(ipKey);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Muitas tentativas incorretas a partir deste endereço IP. Aguarde ${ipCheck.retryAfterSeconds} segundos antes de tentar novamente.`
      });
      return;
    }

    const result = await dbStore.transact((db) => {
      const nowIso = new Date().toISOString();
      db.sessions = db.sessions.filter((s) => s.expiresAt > nowIso);

      const family = db.families.find((f) => f.email.toLowerCase() === cleanEmail);
      if (!family || !verifySecret(password, family.passwordHash)) {
        loginRateLimiter.recordFailure(compositeKey);
        ipRateLimiter.recordFailure(ipKey);
        throw new Error('E-mail ou senha incorretos.');
      }

      loginRateLimiter.recordSuccess(compositeKey);

      if (needsSecretRehash(family.passwordHash)) {
        family.passwordHash = hashSecretSecure(password);
      }

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
      db.sessions.push({ token, familyId: family.id, expiresAt });

      return { token, familyId: family.id };
    });

    const snapshot = buildFamilySnapshot(result.familyId);
    res.json({ token: result.token, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha na autenticação.';
    res.status(401).json({ error: message });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const token = req.sessionToken!;
  await dbStore.transact((db) => {
    db.sessions = db.sessions.filter((s) => s.token !== token);
  });
  res.json({ ok: true });
});

app.post('/api/auth/request-password-reset', async (req: Request, res: Response) => {
  try {
    const clientIp = getClientIp(req);
    const { email } = req.body as { email?: string };
    const cleanEmail = (email || '').trim().toLowerCase();
    const { compositeKey, ipKey } = buildRateLimitKeys(clientIp, cleanEmail || 'anon');
    const rateCheck = resetRateLimiter.check(compositeKey);
    const ipCheck = ipRateLimiter.check(ipKey);

    if (!rateCheck.allowed || !ipCheck.allowed) {
      const retry = rateCheck.retryAfterSeconds || ipCheck.retryAfterSeconds || 60;
      res.status(429).json({ error: 'Muitas solicitações de recuperação. Aguarde ' + retry + ' segundos antes de tentar novamente.' });
      return;
    }

    resetRateLimiter.recordFailure(compositeKey);
    const genericResponse = {
      ok: true,
      message: 'Se este e-mail estiver cadastrado, as instruções seguras de recuperação foram processadas.'
    };

    if (!validateEmail(cleanEmail).valid) {
      res.json(genericResponse);
      return;
    }

    const isProduction = process.env.NODE_ENV === 'production';
    if (isProduction && !isTransactionalEmailConfigured()) {
      res.status(503).json({ error: 'A recuperação de senha está temporariamente indisponível. Tente novamente mais tarde.' });
      return;
    }

    const resetTokenData = await dbStore.transact((db) => {
      const family = db.families.find((f) => f.email.toLowerCase() === cleanEmail);
      if (!family) return null;
      const { token, tokenHash } = generatePasswordResetToken();
      const expiresAt = new Date(Date.now() + 1000 * 60 * 15).toISOString();
      db.passwordResetTokens = db.passwordResetTokens.filter((t) => t.familyId !== family.id);
      db.passwordResetTokens.push({ tokenHash, familyId: family.id, expiresAt, used: false });
      return { token, tokenHash, familyId: family.id, email: cleanEmail };
    });

    if (isProduction && resetTokenData) {
      try {
        const appUrl = (process.env.APP_BASE_URL || '').trim().replace(/\/$/, '');
        const token = resetTokenData.token;
        await sendTransactionalEmail({
          to: resetTokenData.email,
          subject: 'Redefinição de senha — Rotina Mágica',
          text: [
            'Recebemos uma solicitação para redefinir a senha da sua conta Rotina Mágica.',
            '',
            'Seu código de recuperação é: ' + token,
            'Digite este código na tela de recuperação de senha do aplicativo. Ele expira em 15 minutos e só pode ser usado uma vez.',
            appUrl ? 'Acesse o aplicativo: ' + appUrl : '',
            '',
            'Se você não solicitou esta alteração, ignore este e-mail.'
          ].filter(Boolean).join('\n'),
          html: '<p>Recebemos uma solicitação para redefinir a senha da sua conta Rotina Mágica.</p><p>Seu código de recuperação é:</p><p style="font-size:24px;font-weight:bold;letter-spacing:2px">' + token + '</p><p>Digite este código na tela de recuperação de senha do aplicativo. Ele expira em 15 minutos e só pode ser usado uma vez.</p>' +
            (appUrl ? '<p><a href="' + appUrl + '">Abrir Rotina Mágica</a></p>' : '') +
            '<p>Se você não solicitou esta alteração, ignore este e-mail.</p>'
        });
      } catch {
        await dbStore.transact((db) => {
          db.passwordResetTokens = db.passwordResetTokens.filter(
            (record) => record.familyId !== resetTokenData.familyId || record.tokenHash !== resetTokenData.tokenHash
          );
        });
        res.status(502).json({ error: 'Não foi possível enviar o e-mail de recuperação. Tente novamente mais tarde.' });
        return;
      }
    }

    const allowDevTokens = !isProduction && process.env.ENABLE_DEV_RESET_TOKENS !== 'false';
    res.json({
      ...genericResponse,
      ...(allowDevTokens && resetTokenData ? { devResetToken: resetTokenData.token } : {})
    });
  } catch {
    res.status(500).json({ error: 'Erro ao processar solicitação de recuperação de senha.' });
  }
});

app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
  try {
    const clientIp = getClientIp(req);
    const ipCheck = ipRateLimiter.check(`ip:${clientIp}`);
    if (!ipCheck.allowed) {
      res.status(429).json({
        error: `Muitas tentativas. Aguarde ${ipCheck.retryAfterSeconds} segundos.`
      });
      return;
    }

    const { token, newPassword } = req.body as { token?: string; newPassword?: string };

    if (!token || typeof token !== 'string') {
      res.status(400).json({ error: 'Token de recuperação inválido ou ausente.' });
      return;
    }

    const pwdStrength = validatePasswordStrength(newPassword || '');
    if (!pwdStrength.valid) {
      res.status(400).json({ error: pwdStrength.reason });
      return;
    }

    const tokenHash = hashResetToken(token.trim());

    await dbStore.transact((db) => {
      const record = db.passwordResetTokens.find(
        (t) => t.tokenHash === tokenHash && !t.used && new Date(t.expiresAt) > new Date()
      );
      if (!record) {
        ipRateLimiter.recordFailure(`ip:${clientIp}`);
        throw new Error('Token de recuperação expirado ou já utilizado. Solicite um novo link.');
      }

      const family = db.families.find((f) => f.id === record.familyId);
      if (!family) {
        throw new Error('Conta familiar associada não encontrada.');
      }

      family.passwordHash = hashSecretSecure(newPassword!);
      record.used = true;

      // Invalida todas as sessões ativas da família
      db.sessions = db.sessions.filter((s) => s.familyId !== family.id);
    });

    res.json({ ok: true, message: 'Senha atualizada com sucesso. Faça login com a nova senha.' });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Falha ao redefinir senha.' });
  }
});

// Validação parental de PIN com limitação progressiva contra força bruta e elevação da sessão
app.post('/api/auth/verify-pin', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { pin } = req.body as { pin?: string };
  const familyId = req.familyId!;
  const sessionToken = req.sessionToken!;

  const cleanPin = typeof pin === 'string' ? pin.trim() : '';
  if (!/^\d{4}$/.test(cleanPin)) {
    res.status(400).json({ error: 'O PIN parental deve conter exatamente 4 dígitos numéricos.' });
    return;
  }

  try {
    // Failed attempts must commit. Throwing inside transact() rolls back the counter.
    const outcome = await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) return { ok: false as const, status: 404, error: 'Família não encontrada.' };

      const now = Date.now();
      if (fam.parentPinLockedUntil && new Date(fam.parentPinLockedUntil).getTime() > now) {
        const remainingSeconds = Math.ceil((new Date(fam.parentPinLockedUntil).getTime() - now) / 1000);
        return { ok: false as const, status: 429, error: 'PIN bloqueado temporariamente por excesso de tentativas. Aguarde ' + remainingSeconds + ' segundo(s).' };
      }

      if (!verifySecret(cleanPin, fam.parentPinHash)) {
        const attempts = (fam.parentPinAttempts || 0) + 1;
        if (attempts >= 5) {
          fam.parentPinLockedUntil = new Date(now + 60000).toISOString();
          fam.parentPinAttempts = 0;
          return { ok: false as const, status: 429, error: 'PIN incorreto. Limite de tentativas atingido. Bloqueado por 60 segundos.' };
        }
        fam.parentPinAttempts = attempts;
        return { ok: false as const, status: 403, error: 'PIN incorreto. Tentativa ' + attempts + ' de 5.' };
      }

      fam.parentPinAttempts = 0;
      fam.parentPinLockedUntil = undefined;
      if (needsSecretRehash(fam.parentPinHash)) fam.parentPinHash = hashSecretSecure(cleanPin);

      const currentSession = db.sessions.find((s) => s.token === sessionToken);
      if (!currentSession) return { ok: false as const, status: 401, error: 'Sessão expirada. Entre novamente.' };
      currentSession.guardianVerifiedUntil = new Date(now + GUARDIAN_SESSION_TTL_MS).toISOString();
      return { ok: true as const };
    });

    if (!outcome.ok) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }
    const snapshot = buildFamilySnapshot(familyId);
    res.json({ ok: true, snapshot });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Falha ao validar PIN parental.' });
  }
});

// Encerra a elevação parental ao retornar para o Modo Criança
app.post('/api/auth/lock-guardian', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const sessionToken = req.sessionToken!;
  await dbStore.transact((db) => {
    const currentSession = db.sessions.find((s) => s.token === sessionToken);
    if (currentSession) {
      currentSession.guardianVerifiedUntil = undefined;
    }
  });
  res.json({ ok: true });
});

// ============================================================================
// SNAPSHOT E CONFIGURAÇÕES DA FAMÍLIA (ISOLAMENTO MULTI-TENANT ESTRITO)
// ============================================================================

app.get('/api/family/snapshot', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const snapshot = buildFamilySnapshot(req.familyId!);
  if (!snapshot) {
    res.status(404).json({ error: 'Família não encontrada.' });
    return;
  }
  res.json({ snapshot });
});

app.patch('/api/family/settings', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const sessionToken = req.sessionToken!;
    const {
      familyName,
      guardianName,
      currentPin,
      newPin,
      currentPassword,
      newPassword
    } = req.body as Record<string, string>;

    const safeFamilyName = sanitizeText(familyName || '', 100);
    const safeGuardianName = sanitizeText(guardianName || '', 100);

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      if (familyName !== undefined) {
        if (safeFamilyName.length < 2) {
          throw new Error('O nome da família deve ter pelo menos 2 caracteres.');
        }
        fam.familyName = safeFamilyName;
      }

      if (guardianName !== undefined) {
        if (safeGuardianName.length < 2) {
          throw new Error('O nome do responsável deve ter pelo menos 2 caracteres.');
        }
        fam.guardianName = safeGuardianName;
      }

      if (newPin) {
        if (!currentPin || !verifySecret(currentPin.trim(), fam.parentPinHash)) {
          throw new Error('Para alterar o PIN, informe o PIN atual correto.');
        }
        if (!/^\d{4}$/.test(newPin.trim())) {
          throw new Error('O novo PIN parental deve conter exatamente 4 dígitos numéricos.');
        }
        fam.parentPinHash = hashSecretSecure(newPin.trim());
      }

      if (newPassword) {
        if (!currentPassword || !verifySecret(currentPassword, fam.passwordHash)) {
          throw new Error('Para alterar a senha, informe a senha atual correta.');
        }
        const pwdCheck = validatePasswordStrength(newPassword);
        if (!pwdCheck.valid) {
          throw new Error(pwdCheck.reason);
        }
        fam.passwordHash = hashSecretSecure(newPassword);
        // Revoga outras sessões mantendo apenas a sessão atual
        db.sessions = db.sessions.filter((s) => s.familyId !== familyId || s.token === sessionToken);
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar configurações.' });
  }
});

// Portabilidade e Exportação Completa de Dados Familiares (LGPD Art. 18 / GDPR)
app.get('/api/family/export', requireAuth, requireGuardian, (req: AuthenticatedRequest, res: Response) => {
  const familyId = req.familyId!;
  const exportData = dbStore.read((db) => {
    const family = db.families.find((f) => f.id === familyId);
    if (!family) return null;

    const {
      passwordHash: _pw,
      parentPinHash: _pin,
      parentPinSalt: _salt,
      ...safeFamily
    } = family;

    return {
      exportMetadata: {
        appName: 'Rotina Mágica',
        exportDate: new Date().toISOString(),
        compliance: 'LGPD (Lei Geral de Proteção de Dados - Lei nº 13.709/2018, Art. 18 - Portabilidade)',
        childDataProtection: 'Dados restritos exclusivamente ao responsável legal autenticado (Art. 14 da LGPD)'
      },
      family: safeFamily,
      children: db.children.filter((c) => c.familyId === familyId),
      missions: db.missions.filter((m) => m.familyId === familyId),
      completions: db.completions.filter((c) => c.familyId === familyId),
      starTransactions: db.transactions.filter((t) => t.familyId === familyId),
      rewards: db.rewards.filter((r) => r.familyId === familyId),
      redemptions: db.redemptions.filter((r) => r.familyId === familyId)
    };
  });

  if (!exportData) {
    res.status(404).json({ error: 'Dados da família não encontrados.' });
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="rotina-magica-export-${familyId}.json"`
  );
  res.json(exportData);
});

// Exclusão completa de conta e dados (LGPD Art. 18, VI - Direito de Eliminação de Dados)
app.delete('/api/family/account', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  const familyId = req.familyId!;
  await dbStore.transact((db) => {
    db.families = db.families.filter((f) => f.id !== familyId);
    db.children = db.children.filter((c) => c.familyId !== familyId);
    db.missions = db.missions.filter((m) => m.familyId !== familyId);
    db.completions = db.completions.filter((c) => c.familyId !== familyId);
    db.transactions = db.transactions.filter((t) => t.familyId !== familyId);
    db.rewards = db.rewards.filter((r) => r.familyId !== familyId);
    db.redemptions = db.redemptions.filter((r) => r.familyId !== familyId);
    db.sessions = db.sessions.filter((s) => s.familyId !== familyId);
    db.passwordResetTokens = db.passwordResetTokens.filter((t) => t.familyId !== familyId);
  });
  res.json({ ok: true });
});

// ============================================================================
// 4.2. PERFIS INFANTIS (VALIDAÇÃO DE LIMITES NO BACKEND E ISOLAMENTO)
// ============================================================================

const VALID_AVATARS: AvatarId[] = [
  'fox', 'bear', 'lion', 'rabbit', 'panda', 'cat', 'dog', 'star', 'rocket', 'unicorn'
];
const VALID_COLORS: ThemeColor[] = [
  'amber', 'emerald', 'sky', 'rose', 'violet', 'indigo', 'orange'
];

app.post('/api/children', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { name, birthDate, age, avatarId, themeColor, photoUrl } = req.body as {
      name?: string;
      birthDate?: string;
      age?: number;
      avatarId?: AvatarId;
      themeColor?: ThemeColor;
      photoUrl?: string;
    };

    const safeName = sanitizeText(name || '', 60);
    if (!safeName || safeName.length < 2) {
      res.status(400).json({ error: 'Informe o nome ou apelido da criança (mínimo de 2 letras).' });
      return;
    }

    if (photoUrl) {
      const photoCheck = validateProfilePhoto(photoUrl);
      if (!photoCheck.valid) {
        res.status(400).json({ error: photoCheck.reason });
        return;
      }
    }

    const parsedAge =
      age !== undefined && age !== null && String(age).trim() !== '' && !isNaN(Number(age))
        ? Math.max(1, Math.min(18, Math.round(Number(age))))
        : undefined;

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      const limitCheck = canActivateChildProfile(db.children, familyId, fam.planTier);
      if (!limitCheck.allowed) {
        throw new Error(limitCheck.reason);
      }

      const newChild: ChildProfile = {
        id: `child-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        name: safeName,
        age: parsedAge,
        birthDate: birthDate ? sanitizeText(birthDate.trim(), 20) : undefined,
        avatarId: avatarId && VALID_AVATARS.includes(avatarId) ? avatarId : 'fox',
        photoUrl: photoUrl || undefined,
        themeColor: themeColor && VALID_COLORS.includes(themeColor) ? themeColor : 'amber',
        status: 'active',
        createdAt: new Date().toISOString()
      };

      db.children.push(newChild);
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao cadastrar perfil infantil.' });
  }
});

app.patch('/api/children/:childId', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { childId } = req.params;
    const { name, birthDate, age, avatarId, themeColor, status, photoUrl } = req.body as Partial<ChildProfile> & {
      photoUrl?: string | null;
    };

    if (photoUrl !== undefined && photoUrl !== null && photoUrl !== '') {
      const photoCheck = validateProfilePhoto(photoUrl);
      if (!photoCheck.valid) {
        res.status(400).json({ error: photoCheck.reason });
        return;
      }
    }

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      const child = db.children.find((c) => c.id === childId && c.familyId === familyId);
      if (!child) {
        throw new Error('Perfil infantil não encontrado ou pertence a outra família.');
      }

      if (status === 'active' && child.status !== 'active') {
        const limitCheck = canActivateChildProfile(db.children, familyId, fam.planTier, child.id);
        if (!limitCheck.allowed) {
          throw new Error(limitCheck.reason);
        }
      }

      if (typeof name === 'string') {
        const safeName = sanitizeText(name, 60);
        if (safeName.length < 2) {
          throw new Error('O nome ou apelido deve ter pelo menos 2 caracteres.');
        }
        child.name = safeName;
      }
      if (age !== undefined) {
        if (age === null || String(age).trim() === '') {
          child.age = undefined;
        } else {
          const numAge = Math.round(Number(age));
          child.age = !isNaN(numAge) && numAge >= 1 && numAge <= 18 ? numAge : undefined;
        }
      }
      if (birthDate !== undefined) {
        child.birthDate = birthDate ? sanitizeText(birthDate.trim(), 20) : undefined;
      }
      if (avatarId && VALID_AVATARS.includes(avatarId)) child.avatarId = avatarId;
      if (themeColor && VALID_COLORS.includes(themeColor)) child.themeColor = themeColor;
      if (photoUrl !== undefined) {
        child.photoUrl = photoUrl ? photoUrl : undefined;
      }
      if (status === 'active' || status === 'archived') {
        child.status = status;
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar perfil infantil.' });
  }
});

app.delete('/api/children/:childId', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { childId } = req.params;

    await dbStore.transact((db) => {
      const childIndex = db.children.findIndex((c) => c.id === childId && c.familyId === familyId);
      if (childIndex === -1) {
        throw new Error('Perfil infantil não encontrado.');
      }

      if (db.children.filter((c) => c.familyId === familyId).length <= 1) {
        throw new Error('A família deve manter pelo menos 1 perfil infantil cadastrado.');
      }

      db.children.splice(childIndex, 1);
      // Reatribui missões/recompensas exclusivas para 'all' ou remove registros órfãos da criança excluída
      for (const m of db.missions) {
        if (m.familyId === familyId && m.childId === childId) {
          m.childId = 'all';
        }
      }
      for (const r of db.rewards) {
        if (r.familyId === familyId && r.authorizedChildId === childId) {
          r.authorizedChildId = 'all';
        }
      }
      db.completions = db.completions.filter((c) => !(c.familyId === familyId && c.childId === childId));
      db.transactions = db.transactions.filter((t) => !(t.familyId === familyId && t.childId === childId));
      db.redemptions = db.redemptions.filter((r) => !(r.familyId === familyId && r.childId === childId));
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao remover perfil infantil.' });
  }
});

// ============================================================================
// 4.3. ROTINAS E MISSÕES
// ============================================================================

app.post('/api/missions', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const {
      childId,
      title,
      description,
      category,
      icon,
      starsReward,
      daysOfWeek,
      scheduledTime,
      frequency,
      requiresApproval
    } = req.body as {
      childId?: string;
      title?: string;
      description?: string;
      category?: MissionCategory;
      icon?: string;
      starsReward?: number;
      daysOfWeek?: DayOfWeek[];
      scheduledTime?: string;
      frequency?: MissionFrequency;
      requiresApproval?: boolean;
    };

    const safeTitle = sanitizeText(title || '', 120);
    const safeDescription = sanitizeText(description || '', 400);

    if (!safeTitle || safeTitle.length < 3) {
      res.status(400).json({ error: 'Informe um título claro para a missão (mínimo de 3 caracteres).' });
      return;
    }

    const stars = Number(starsReward);
    if (!Number.isFinite(stars) || stars < 1 || stars > 100) {
      res.status(400).json({ error: 'A quantidade de estrelas deve ser entre 1 e 100.' });
      return;
    }

    const daysValidation = validateDaysOfWeek(daysOfWeek);
    if (!daysValidation.valid) {
      res.status(400).json({ error: daysValidation.reason });
      return;
    }

    const validCategory: MissionCategory =
      category && MISSION_CATEGORIES.includes(category) ? category : 'Personalizadas';

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      const limitCheck = canActivateMission(db.missions, familyId, fam.planTier);
      if (!limitCheck.allowed) {
        throw new Error(limitCheck.reason);
      }

      if (childId && childId !== 'all') {
        const ownsChild = db.children.some((c) => c.id === childId && c.familyId === familyId);
        if (!ownsChild) {
          throw new Error('Perfil infantil inválido para esta família.');
        }
      }

      const newMission: Mission = {
        id: `mis-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        childId: childId || 'all',
        title: safeTitle,
        description: safeDescription,
        category: validCategory,
        icon: sanitizeText(icon || 'sparkles', 30) || 'sparkles',
        starsReward: Math.round(stars),
        daysOfWeek: daysValidation.days,
        scheduledTime: scheduledTime ? sanitizeText(scheduledTime.trim(), 10) : undefined,
        frequency: frequency === 'weekly' || frequency === 'custom' ? frequency : 'daily',
        requiresApproval: Boolean(requiresApproval),
        status: 'active',
        createdAt: new Date().toISOString()
      };

      db.missions.push(newMission);
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao criar missão.' });
  }
});

app.patch('/api/missions/:missionId', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { missionId } = req.params;
    const updates = req.body as Partial<Mission>;

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      const mission = db.missions.find((m) => m.id === missionId && m.familyId === familyId);
      if (!mission) {
        throw new Error('Missão não encontrada ou pertence a outra família.');
      }

      if (updates.status === 'active' && mission.status !== 'active') {
        const limitCheck = canActivateMission(db.missions, familyId, fam.planTier, mission.id);
        if (!limitCheck.allowed) {
          throw new Error(limitCheck.reason);
        }
      }

      if (typeof updates.title === 'string') {
        const safeTitle = sanitizeText(updates.title, 120);
        if (safeTitle.length < 3) {
          throw new Error('O título da missão deve ter pelo menos 3 caracteres.');
        }
        mission.title = safeTitle;
      }
      if (typeof updates.description === 'string') {
        mission.description = sanitizeText(updates.description, 400);
      }
      if (updates.category && MISSION_CATEGORIES.includes(updates.category)) {
        mission.category = updates.category;
      }
      if (typeof updates.icon === 'string') {
        mission.icon = sanitizeText(updates.icon, 30) || 'sparkles';
      }
      if (updates.starsReward !== undefined) {
        const stars = Number(updates.starsReward);
        if (!Number.isFinite(stars) || stars < 1 || stars > 100) {
          throw new Error('A recompensa deve estar entre 1 e 100 estrelas.');
        }
        mission.starsReward = Math.round(stars);
      }
      if (updates.daysOfWeek !== undefined) {
        const daysValidation = validateDaysOfWeek(updates.daysOfWeek);
        if (!daysValidation.valid) {
          throw new Error(daysValidation.reason);
        }
        mission.daysOfWeek = daysValidation.days;
      }
      if (updates.scheduledTime !== undefined) {
        mission.scheduledTime = updates.scheduledTime ? sanitizeText(updates.scheduledTime.trim(), 10) : undefined;
      }
      if (updates.frequency === 'daily' || updates.frequency === 'weekly' || updates.frequency === 'custom') {
        mission.frequency = updates.frequency;
      }
      if (typeof updates.requiresApproval === 'boolean') {
        mission.requiresApproval = updates.requiresApproval;
      }
      if (updates.childId) {
        if (updates.childId !== 'all') {
          const ownsChild = db.children.some((c) => c.id === updates.childId && c.familyId === familyId);
          if (!ownsChild) {
            throw new Error('Perfil infantil inválido para esta família.');
          }
        }
        mission.childId = updates.childId;
      }
      if (updates.status === 'active' || updates.status === 'paused') {
        mission.status = updates.status;
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar missão.' });
  }
});

app.delete('/api/missions/:missionId', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { missionId } = req.params;

    await dbStore.transact((db) => {
      const idx = db.missions.findIndex((m) => m.id === missionId && m.familyId === familyId);
      if (idx === -1) {
        throw new Error('Missão não encontrada ou pertence a outra família.');
      }
      db.missions.splice(idx, 1);
      // Remove conclusões pendentes dessa missão mantendo histórico de transações já aprovadas intacto
      db.completions = db.completions.filter(
        (c) => !(c.familyId === familyId && c.missionId === missionId && c.status === 'pending_approval')
      );
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao excluir missão.' });
  }
});

// ============================================================================
// 4.4. CONCLUSÃO DE MISSÕES E TRANSAÇÕES ATÔMICAS DE ESTRELAS
// ============================================================================

app.post('/api/missions/:missionId/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { missionId } = req.params;
    const { childId, dateKey, idempotencyKey } = req.body as {
      childId?: string;
      dateKey?: string;
      idempotencyKey?: string;
    };
    const targetDate = dateKey || getTodayDateKey();

    if (!childId) {
      res.status(400).json({ error: 'Selecione qual criança está concluindo a missão.' });
      return;
    }

    const dateValidation = validateCompletionDateKey(targetDate);
    if (!dateValidation.valid) {
      res.status(400).json({ error: dateValidation.reason });
      return;
    }

    const cleanIdempotencyKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
        ? sanitizeText(idempotencyKey.trim(), 80)
        : undefined;

    await dbStore.transact((db) => {
      // Idempotência: se requisição repetida com mesma chave já foi processada, ignora duplicação
      if (cleanIdempotencyKey) {
        const existingByIdempotency = db.completions.find(
          (c) => c.familyId === familyId && c.idempotencyKey === cleanIdempotencyKey
        );
        if (existingByIdempotency) {
          return;
        }
      }

      const mission = db.missions.find((m) => m.id === missionId && m.familyId === familyId);
      if (!mission) {
        throw new Error('Missão não encontrada.');
      }
      if (mission.status !== 'active') {
        throw new Error('Esta missão está pausada no momento.');
      }

      const child = db.children.find((c) => c.id === childId && c.familyId === familyId);
      if (!child || child.status !== 'active') {
        throw new Error('Perfil infantil inválido ou arquivado.');
      }

      if (mission.childId !== 'all' && mission.childId !== child.id) {
        throw new Error('Esta missão pertence a outro perfil infantil.');
      }

      if (
        dateValidation.dayOfWeek !== undefined &&
        Array.isArray(mission.daysOfWeek) &&
        !mission.daysOfWeek.includes(dateValidation.dayOfWeek)
      ) {
        throw new Error('Esta missão não está programada para este dia da semana.');
      }

      if (hasDuplicateCompletionForDate(db.completions, mission.id, child.id, targetDate)) {
        throw new Error('Esta missão já foi concluída hoje! Não é possível ganhar estrelas duplicadas.');
      }

      const now = new Date().toISOString();
      const completionId = `comp-${crypto.randomUUID().slice(0, 8)}`;
      const initialStatus = mission.requiresApproval ? 'pending_approval' : 'approved';

      const completion: MissionCompletion = {
        id: completionId,
        familyId,
        missionId: mission.id,
        childId: child.id,
        dateKey: targetDate,
        status: initialStatus,
        starsAwarded: mission.starsReward,
        completedAt: now,
        reviewedAt: initialStatus === 'approved' ? now : undefined,
        idempotencyKey: cleanIdempotencyKey
      };

      db.completions.push(completion);

      if (initialStatus === 'approved' && !hasStarRewardForCompletion(db.transactions, completionId)) {
        const tx: StarTransaction = {
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: child.id,
          type: 'mission_reward',
          amount: mission.starsReward,
          description: `Missão concluída: ${mission.title}`,
          referenceId: completionId,
          idempotencyKey: cleanIdempotencyKey,
          createdAt: now
        };
        db.transactions.push(tx);
      }
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao concluir missão.' });
  }
});

app.post('/api/completions/:completionId/review', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { completionId } = req.params;
    const { decision, reviewNote } = req.body as {
      decision?: 'approved' | 'rejected';
      reviewNote?: string;
    };

    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'Decisão inválida. Escolha aprovar ou recusar.' });
      return;
    }

    await dbStore.transact((db) => {
      const completion = db.completions.find((c) => c.id === completionId && c.familyId === familyId);
      if (!completion) {
        throw new Error('Registro de conclusão não encontrado.');
      }
      if (completion.status !== 'pending_approval') {
        throw new Error('Esta missão já foi avaliada anteriormente.');
      }

      const mission = db.missions.find((m) => m.id === completion.missionId && m.familyId === familyId);
      const now = new Date().toISOString();

      completion.status = decision;
      completion.reviewedAt = now;
      completion.reviewNote = reviewNote ? sanitizeText(reviewNote, 300) : undefined;

      if (decision === 'approved' && !hasStarRewardForCompletion(db.transactions, completion.id)) {
        const tx: StarTransaction = {
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: completion.childId,
          type: 'mission_reward',
          amount: completion.starsAwarded,
          description: `Missão aprovada: ${mission ? mission.title : 'Missão do dia'}`,
          referenceId: completion.id,
          createdAt: now
        };
        db.transactions.push(tx);
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao avaliar missão.' });
  }
});

// Ajuste manual auditável de estrelas (bônus especial ou correção pelo responsável)
app.post('/api/stars/adjust', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { childId, amount, description, idempotencyKey } = req.body as {
      childId?: string;
      amount?: number;
      description?: string;
      idempotencyKey?: string;
    };

    if (!childId) {
      res.status(400).json({ error: 'Selecione a criança para o ajuste de estrelas.' });
      return;
    }

    const numAmount = Number(amount);
    const safeDesc = sanitizeText(description || '', 200);
    const cleanIdempotencyKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
        ? sanitizeText(idempotencyKey.trim(), 80)
        : undefined;

    await dbStore.transact((db) => {
      if (cleanIdempotencyKey) {
        const existingTx = db.transactions.find(
          (t) => t.familyId === familyId && t.idempotencyKey === cleanIdempotencyKey
        );
        if (existingTx) return;
      }

      const child = db.children.find((c) => c.id === childId && c.familyId === familyId);
      if (!child) {
        throw new Error('Perfil infantil não encontrado nesta família.');
      }

      const currentBalance = calculateChildStarBalance(db.transactions, child.id, familyId);
      const validation = validateManualStarAdjustment({
        amount: numAmount,
        currentBalance,
        description: safeDesc
      });

      if (!validation.valid) {
        throw new Error(validation.reason);
      }

      db.transactions.push({
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        childId: child.id,
        type: 'manual_adjustment',
        amount: numAmount,
        description: safeDesc,
        idempotencyKey: cleanIdempotencyKey,
        createdAt: new Date().toISOString()
      });
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao ajustar saldo de estrelas.' });
  }
});

// ============================================================================
// 4.5. RECOMPENSAS E RESGATES
// ============================================================================

app.post('/api/rewards', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { title, description, icon, costStars, authorizedChildId, redemptionLimit } = req.body as {
      title?: string;
      description?: string;
      icon?: string;
      costStars?: number;
      authorizedChildId?: string;
      redemptionLimit?: number;
    };

    const safeTitle = sanitizeText(title || '', 120);
    const safeDescription = sanitizeText(description || '', 400);

    if (!safeTitle || safeTitle.length < 3) {
      res.status(400).json({ error: 'Informe o nome da recompensa (mínimo de 3 caracteres).' });
      return;
    }

    const cost = Number(costStars);
    if (!Number.isFinite(cost) || cost < 1 || cost > 1000) {
      res.status(400).json({ error: 'O custo da recompensa deve ser entre 1 e 1000 estrelas.' });
      return;
    }

    await dbStore.transact((db) => {
      if (authorizedChildId && authorizedChildId !== 'all') {
        const ownsChild = db.children.some((c) => c.id === authorizedChildId && c.familyId === familyId);
        if (!ownsChild) {
          throw new Error('Perfil infantil inválido para esta família.');
        }
      }

      const reward: Reward = {
        id: `rew-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        authorizedChildId: authorizedChildId || 'all',
        title: safeTitle,
        description: safeDescription,
        icon: sanitizeText(icon || 'gift', 30) || 'gift',
        costStars: Math.round(cost),
        available: true,
        redemptionLimit:
          redemptionLimit && Number(redemptionLimit) > 0 ? Math.round(Number(redemptionLimit)) : undefined,
        redemptionsCount: 0,
        createdAt: new Date().toISOString()
      };
      db.rewards.push(reward);
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao cadastrar recompensa.' });
  }
});

app.patch('/api/rewards/:rewardId', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { rewardId } = req.params;
    const updates = req.body as Partial<Reward> & { redemptionLimit?: number | null };

    await dbStore.transact((db) => {
      const reward = db.rewards.find((r) => r.id === rewardId && r.familyId === familyId);
      if (!reward) {
        throw new Error('Recompensa não encontrada.');
      }

      if (typeof updates.title === 'string') {
        const safeTitle = sanitizeText(updates.title, 120);
        if (safeTitle.length < 3) {
          throw new Error('O nome da recompensa deve ter pelo menos 3 caracteres.');
        }
        reward.title = safeTitle;
      }
      if (typeof updates.description === 'string') {
        reward.description = sanitizeText(updates.description, 400);
      }
      if (typeof updates.icon === 'string') {
        reward.icon = sanitizeText(updates.icon, 30) || 'gift';
      }
      if (updates.costStars !== undefined) {
        const cost = Number(updates.costStars);
        if (!Number.isFinite(cost) || cost < 1 || cost > 1000) {
          throw new Error('O custo em estrelas deve ser entre 1 e 1000.');
        }
        reward.costStars = Math.round(cost);
      }
      if (typeof updates.available === 'boolean') {
        reward.available = updates.available;
      }
      if (updates.authorizedChildId) {
        if (updates.authorizedChildId !== 'all') {
          const ownsChild = db.children.some(
            (c) => c.id === updates.authorizedChildId && c.familyId === familyId
          );
          if (!ownsChild) {
            throw new Error('Perfil infantil inválido para esta família.');
          }
        }
        reward.authorizedChildId = updates.authorizedChildId;
      }
      if (updates.redemptionLimit !== undefined) {
        if (updates.redemptionLimit === null || Number(updates.redemptionLimit) <= 0) {
          reward.redemptionLimit = undefined;
        } else {
          reward.redemptionLimit = Math.round(Number(updates.redemptionLimit));
        }
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar recompensa.' });
  }
});

app.delete('/api/rewards/:rewardId', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { rewardId } = req.params;

    await dbStore.transact((db) => {
      const idx = db.rewards.findIndex((r) => r.id === rewardId && r.familyId === familyId);
      if (idx === -1) {
        throw new Error('Recompensa não encontrada.');
      }
      db.rewards.splice(idx, 1);
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao excluir recompensa.' });
  }
});

app.post('/api/rewards/:rewardId/redeem', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { rewardId } = req.params;
    const { childId, idempotencyKey } = req.body as { childId?: string; idempotencyKey?: string };

    if (!childId) {
      res.status(400).json({ error: 'Selecione a criança para solicitar o resgate.' });
      return;
    }

    const cleanIdempotencyKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim().length > 0
        ? sanitizeText(idempotencyKey.trim(), 80)
        : undefined;

    await dbStore.transact((db) => {
      if (cleanIdempotencyKey) {
        const existingRedemption = db.redemptions.find(
          (r) => r.familyId === familyId && r.idempotencyKey === cleanIdempotencyKey
        );
        if (existingRedemption) {
          return;
        }
      }

      const reward = db.rewards.find((r) => r.id === rewardId && r.familyId === familyId);
      if (!reward) throw new Error('Recompensa não encontrada.');

      const child = db.children.find((c) => c.id === childId && c.familyId === familyId);
      if (!child) throw new Error('Perfil infantil não encontrado.');

      const currentBalance = calculateChildStarBalance(db.transactions, child.id, familyId);
      const validation = validateRewardRedemptionRequest({
        reward,
        child,
        familyId,
        currentBalance
      });

      if (!validation.allowed) {
        throw new Error(validation.reason || 'Não foi possível solicitar o resgate.');
      }

      const now = new Date().toISOString();
      const redemptionId = `red-${crypto.randomUUID().slice(0, 8)}`;

      const redemption: RewardRedemption = {
        id: redemptionId,
        familyId,
        rewardId: reward.id,
        childId: child.id,
        rewardTitle: reward.title,
        costStars: reward.costStars,
        status: 'requested',
        requestedAt: now,
        updatedAt: now,
        idempotencyKey: cleanIdempotencyKey
      };

      db.redemptions.push(redemption);
      reward.redemptionsCount += 1;

      const debitTx: StarTransaction = {
        id: `tx-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        childId: child.id,
        type: 'reward_redemption',
        amount: -reward.costStars,
        description: `Solicitação de resgate: ${reward.title}`,
        referenceId: redemptionId,
        idempotencyKey: cleanIdempotencyKey,
        createdAt: now
      };

      db.transactions.push(debitTx);
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao solicitar resgate.' });
  }
});

app.post('/api/redemptions/:redemptionId/status', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { redemptionId } = req.params;
    const { nextStatus, responseNote } = req.body as {
      nextStatus?: RedemptionStatus;
      responseNote?: string;
    };

    if (!nextStatus) {
      res.status(400).json({ error: 'Informe o novo estado do resgate.' });
      return;
    }

    await dbStore.transact((db) => {
      const redemption = db.redemptions.find((r) => r.id === redemptionId && r.familyId === familyId);
      if (!redemption) {
        throw new Error('Solicitação de resgate não encontrada.');
      }

      const transition = evaluateRedemptionTransition(redemption.status, nextStatus);
      if (!transition.valid) {
        throw new Error(transition.reason || 'Transição de estado inválida.');
      }

      const now = new Date().toISOString();
      redemption.status = nextStatus;
      redemption.updatedAt = now;
      if (responseNote) {
        redemption.responseNote = sanitizeText(responseNote, 300);
      }

      if (transition.shouldRefundStars) {
        const alreadyRefunded = db.transactions.some(
          (tx) => tx.type === 'redemption_refund' && tx.referenceId === redemption.id
        );
        if (!alreadyRefunded) {
          db.transactions.push({
            id: `tx-${crypto.randomUUID().slice(0, 8)}`,
            familyId,
            childId: redemption.childId,
            type: 'redemption_refund',
            amount: redemption.costStars,
            description: `Estorno de estrelas (${nextStatus === 'rejected' ? 'resgate recusado' : 'resgate cancelado'}): ${redemption.rewardTitle}`,
            referenceId: redemption.id,
            createdAt: now
          });

          const reward = db.rewards.find((r) => r.id === redemption.rewardId && r.familyId === familyId);
          if (reward && reward.redemptionsCount > 0) {
            reward.redemptionsCount -= 1;
          }
        }
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar resgate.' });
  }
});

// ============================================================================
// 4.5. LOJA DA LUMI, GUARDA-ROUPA & MODELOS PRONTOS DE ROTINAS E PREMIAÇÕES
// ============================================================================

app.post('/api/children/:childId/lumi-customization', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { childId } = req.params;
    const customization = req.body as Partial<LumiCustomization>;

    await dbStore.transact((db) => {
      const child = db.children.find((c) => c.id === childId && c.familyId === familyId);
      if (!child) {
        throw new Error('Perfil infantil não encontrado nesta família.');
      }

      const current = child.lumiCustomization || { ...DEFAULT_LUMI_CUSTOMIZATION };
      const unlocked = new Set(current.unlockedItems || ['cozy_room']);

      if (customization.equippedScenery && unlocked.has(customization.equippedScenery)) {
        current.equippedScenery = customization.equippedScenery;
      }
      if (customization.equippedHead !== undefined) {
        current.equippedHead = customization.equippedHead && unlocked.has(customization.equippedHead) ? customization.equippedHead : undefined;
      }
      if (customization.equippedFace !== undefined) {
        current.equippedFace = customization.equippedFace && unlocked.has(customization.equippedFace) ? customization.equippedFace : undefined;
      }
      if (customization.equippedNeck !== undefined) {
        current.equippedNeck = customization.equippedNeck && unlocked.has(customization.equippedNeck) ? customization.equippedNeck : undefined;
      }
      if (customization.equippedHand !== undefined) {
        current.equippedHand = customization.equippedHand && unlocked.has(customization.equippedHand) ? customization.equippedHand : undefined;
      }

      current.unlockedItems = Array.from(unlocked);
      child.lumiCustomization = current;
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Falha ao atualizar visual da Lumi.' });
  }
});

app.post('/api/children/:childId/lumi-shop/buy', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { childId } = req.params;
    const { itemId } = req.body as { itemId?: LumiAccessoryId | LumiSceneryId };

    if (!itemId) {
      res.status(400).json({ error: 'Item não especificado.' });
      return;
    }

    const shopItem = LUMI_SHOP_ITEMS.find((it) => it.id === itemId);
    if (!shopItem) {
      res.status(400).json({ error: 'Item não existe no catálogo da lojinha.' });
      return;
    }

    await dbStore.transact((db) => {
      const child = db.children.find((c) => c.id === childId && c.familyId === familyId);
      if (!child) {
        throw new Error('Perfil infantil não encontrado.');
      }

      const current = child.lumiCustomization || { ...DEFAULT_LUMI_CUSTOMIZATION };
      const unlocked = new Set(current.unlockedItems || ['cozy_room']);

      if (unlocked.has(itemId)) {
        throw new Error('Você já possui este item no seu guarda-roupa!');
      }

      const currentBalance = calculateChildStarBalance(db.transactions, child.id, familyId);
      if (currentBalance < shopItem.costStars) {
        throw new Error(`Estrelas insuficientes! Você tem ${currentBalance} estrelas e precisa de ${shopItem.costStars}.`);
      }

      const now = new Date().toISOString();
      if (shopItem.costStars > 0) {
        const tx: StarTransaction = {
          id: `tx-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: child.id,
          type: 'lumi_shop_purchase',
          amount: -shopItem.costStars,
          description: `Lojinha da Lumi: ${shopItem.name}`,
          referenceId: `lumi-item-${itemId}`,
          createdAt: now
        };
        db.transactions.push(tx);
      }

      unlocked.add(itemId);
      current.unlockedItems = Array.from(unlocked);

      // Auto-equip item recém-comprado
      if (shopItem.category === 'scenery') {
        current.equippedScenery = itemId as LumiSceneryId;
      } else if (shopItem.category === 'head') {
        current.equippedHead = itemId as LumiAccessoryId;
      } else if (shopItem.category === 'face') {
        current.equippedFace = itemId as LumiAccessoryId;
      } else if (shopItem.category === 'neck') {
        current.equippedNeck = itemId as LumiAccessoryId;
      } else if (shopItem.category === 'hand') {
        current.equippedHand = itemId as LumiAccessoryId;
      }

      child.lumiCustomization = current;
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Falha ao comprar item na lojinha.' });
  }
});

app.post('/api/templates/apply-routine', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { packId, targetChildId } = req.body as { packId?: string; targetChildId?: string };

    const pack = ROUTINE_TEMPLATE_PACKS.find((p) => p.id === packId);
    if (!pack) {
      res.status(404).json({ error: 'Pacote de rotina não encontrado.' });
      return;
    }

    const currentFam = dbStore.read((db) => db.families.find((f) => f.id === familyId));
    if (!currentFam) {
      res.status(404).json({ error: 'Família não encontrada.' });
      return;
    }

    if (pack.isPremiumOnly && currentFam.planTier !== 'premium') {
      res.status(403).json({ error: 'Este pacote de rotina avançado é exclusivo para assinantes do Plano Família Premium.' });
      return;
    }

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      if (targetChildId && targetChildId !== 'all') {
        const childExists = db.children.some((c) => c.id === targetChildId && c.familyId === familyId);
        if (!childExists) throw new Error('Criança selecionada não encontrada.');
      }

      const assignedChildId = targetChildId || 'all';
      const now = new Date().toISOString();

      for (const tpl of pack.missions) {
        // Reapplying a routine pack must not create duplicate missions.
        const normalizedTitle = tpl.title.trim().toLocaleLowerCase('pt-BR');
        const alreadyExists = db.missions.some((mission) =>
          mission.familyId === familyId && mission.childId === assignedChildId &&
          mission.title.trim().toLocaleLowerCase('pt-BR') === normalizedTitle
        );
        if (alreadyExists) continue;

        const limitCheck = canActivateMission(db.missions, familyId, fam.planTier);
        if (!limitCheck.allowed) {
          throw new Error(`Limite de missões do seu plano atingido ao tentar adicionar "${tpl.title}". Faça upgrade para Premium para ter até 100 missões ativas.`);
        }

        const newMission: Mission = {
          id: `m-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId: assignedChildId,
          title: tpl.title,
          description: tpl.description,
          category: tpl.category,
          icon: tpl.icon,
          starsReward: tpl.starsReward,
          daysOfWeek: tpl.daysOfWeek,
          scheduledTime: tpl.scheduledTime,
          frequency: tpl.frequency,
          requiresApproval: tpl.requiresApproval,
          status: 'active',
          createdAt: now
        };
        db.missions.push(newMission);
      }
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Falha ao aplicar pacote de rotina.' });
  }
});

app.post('/api/templates/apply-reward', requireAuth, requireGuardian, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { templateId, targetChildId, costStars } = req.body as {
      templateId?: string;
      targetChildId?: string;
      costStars?: number;
    };

    const tpl = REWARD_TEMPLATES.find((r) => r.id === templateId);
    if (!tpl) {
      res.status(404).json({ error: 'Modelo de recompensa não encontrado.' });
      return;
    }

    const currentFam = dbStore.read((db) => db.families.find((f) => f.id === familyId));
    if (!currentFam) {
      res.status(404).json({ error: 'Família não encontrada.' });
      return;
    }

    if (tpl.isPremiumOnly && currentFam.planTier !== 'premium') {
      res.status(403).json({ error: 'Este modelo de recompensa exclusivo requer o Plano Família Premium.' });
      return;
    }

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      const assignedChildId = targetChildId && targetChildId !== 'all' ? targetChildId : 'all';
      if (assignedChildId !== 'all') {
        const childExists = db.children.some((c) => c.id === assignedChildId && c.familyId === familyId);
        if (!childExists) throw new Error('Criança selecionada não encontrada.');
      }

      const normalizedTitle = tpl.title.trim().toLocaleLowerCase('pt-BR');
      const alreadyExists = db.rewards.some((reward) =>
        reward.familyId === familyId && reward.authorizedChildId === assignedChildId &&
        reward.title.trim().toLocaleLowerCase('pt-BR') === normalizedTitle
      );
      if (alreadyExists) return;

      const finalCost = costStars && Number(costStars) > 0 ? Math.round(Number(costStars)) : tpl.suggestedCostStars;
      const now = new Date().toISOString();

      const newReward: Reward = {
        id: `rew-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        authorizedChildId: assignedChildId,
        title: tpl.title,
        description: tpl.description,
        icon: tpl.icon,
        costStars: finalCost,
        available: true,
        redemptionsCount: 0,
        createdAt: now
      };
      db.rewards.push(newReward);
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Falha ao adicionar recompensa pronta.' });
  }
});

// ============================================================================
// 5. PLANOS E MONETIZAÇÃO STRIPE & GEO-CURRENCY
// ============================================================================

// Optional local Kokoro TTS bridge. Browser speech remains the fallback.
app.post('/api/tts/synthesize', async (req: Request, res: Response) => {
  const { text, lang } = req.body as { text?: unknown; lang?: unknown };
  if (typeof text !== 'string' || !text.trim() || text.length > 5000) {
    res.status(400).json({ error: 'Texto inválido para síntese de voz.' }); return;
  }
  if (lang !== 'pt-BR' && lang !== 'en-US') {
    res.status(400).json({ error: 'Idioma não suportado.' }); return;
  }
  const useAira = process.env.LUMI_TTS_PROVIDER === 'aira' && lang === 'pt-BR';
  const provider = useAira ? 'aira' : 'kokoro';
  const serviceUrl = useAira
    ? (process.env.LUMI_TTS_AIRA_URL || 'https://plataformastops-kokoro-tts-aira.hf.space').replace(/\/+$/, '')
    : (process.env.KOKORO_TTS_URL || 'http://127.0.0.1:8765').replace(/\/+$/, '');
  const startTime = Date.now();
  try {
    const upstream = await fetch(useAira ? serviceUrl + '/v1/audio/speech' : serviceUrl + '/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(useAira ? { input: text.trim(), voice: process.env.LUMI_TTS_AIRA_VOICE || 'pf_dora', speed: 1.0 } : { text: text.trim(), lang }),
      signal: AbortSignal.timeout(useAira ? 12_000 : 3_000)
    });
    if (!upstream.ok) {
      console.warn(`[TTS Bridge] Provedor ${provider} retornou status ${upstream.status}.`);
      res.status(502).json({ error: 'Serviço de voz indisponível.' });
      return;
    }
    const audio = Buffer.from(await upstream.arrayBuffer());
    if (useAira && (audio.length < 12 || audio.toString('ascii', 0, 4) !== 'RIFF' || audio.toString('ascii', 8, 12) !== 'WAVE')) {
      console.warn('[TTS Bridge] O provedor AIRA retornou áudio WAV inválido.');
      res.status(502).json({ error: 'Formato de áudio inválido.' });
      return;
    }
    if (!audio.length || audio.length > 15 * 1024 * 1024) {
      console.warn(`[TTS Bridge] Resposta de áudio vazia ou excessiva do provedor ${provider}.`);
      res.status(502).json({ error: 'Resposta de áudio inválida.' });
      return;
    }
    const elapsedMs = Date.now() - startTime;
    const cacheStatus = upstream.headers.get('x-audio-cache') || 'N/A';
    console.log(`[TTS Bridge] Áudio sintetizado com sucesso [${lang}] (${audio.length} bytes, ${elapsedMs}ms, cache: ${cacheStatus})`);

    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/wav');
    res.setHeader('Cache-Control', 'no-store');
    if (upstream.headers.has('x-audio-duration')) {
      res.setHeader('X-Audio-Duration', upstream.headers.get('x-audio-duration')!);
    }
    if (upstream.headers.has('x-audio-cache')) {
      res.setHeader('X-Audio-Cache', cacheStatus);
    }
    res.send(audio);
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.warn(`[TTS Bridge] Falha no provedor ${provider} em ${serviceUrl} (${errMsg}). Utilizando fallback Web Speech.`);
    res.status(503).json({ error: 'Provedor de voz indisponível ou demorou a responder; usando voz do navegador.' });
  }
});

// Endpoint oficial de identificação de região comercial, idioma e moeda pelo IP
app.get('/api/region', handleGetRegion);

// Legado / compatibilidade com clientes anteriores
app.get('/api/geo-currency', handleGetRegion);

app.post('/api/billing/checkout-session', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { cycle, currency } = req.body as {
    cycle?: 'monthly' | 'yearly';
    currency?: SupportedCurrency;
  };
  const billingCycle = cycle === 'yearly' ? 'yearly' : 'monthly';
  const validCurrency: SupportedCurrency =
    currency === 'USD' || currency === 'EUR' || currency === 'BRL' ? currency : 'BRL';
  const serverPrices = PLAN_CONFIGS.premium.prices[validCurrency];
  const officialPrice = billingCycle === 'yearly' ? serverPrices.yearly : serverPrices.monthly;

  // Seleção e validação do priceId oficial do Stripe para a moeda e periodicidade
  const priceEnvKey = getPriceEnvKey(validCurrency, billingCycle);
  const resolvedPriceId = getResolvedPriceId(validCurrency, billingCycle);

  if (!isStripeBillingConfigured()) {
    res.status(200).json({
      configured: false,
      error:
        'Provedor de pagamentos (Stripe) ainda não configurado neste ambiente. Conforme as diretrizes de segurança, pagamentos aprovados não são simulados e o aplicativo permanece 100% funcional no Plano Gratuito.',
      missingEnvVars: [
        'STRIPE_SECRET_KEY',
        'STRIPE_WEBHOOK_SECRET',
        priceEnvKey
      ],
      selectedPlan: {
        cycle: billingCycle,
        currency: validCurrency,
        price: officialPrice,
        priceId: resolvedPriceId,
        priceBrl:
          billingCycle === 'yearly'
            ? PLAN_CONFIGS.premium.yearlyPriceBrl
            : PLAN_CONFIGS.premium.monthlyPriceBrl
      }
    });
    return;
  }

  if (!resolvedPriceId) {
    res.status(400).json({
      configured: true,
      error: `ID de preço do Stripe ausente no servidor (${priceEnvKey}). Configure o identificador de preço da conta oficial acct_1UR8d5JKSqr8gbEa.`
    });
    return;
  }

  const familyId = req.familyId!;
  const family = dbStore.read((db) => db.families.find((f) => f.id === familyId));
  if (!family) {
    res.status(404).json({ error: 'Família não encontrada.' });
    return;
  }

  const appBaseUrl =
    process.env.APP_BASE_URL ||
    `${req.protocol}://${req.get('host') || 'localhost:3001'}`;

  const sessionResult = await createStripeCheckoutSession({
    familyId,
    familyEmail: family.email,
    priceId: resolvedPriceId,
    appBaseUrl,
    billingCycle
  });

  if (!sessionResult.url) {
    res.status(502).json({
      configured: true,
      error: sessionResult.error || 'Falha ao criar sessão de checkout no Stripe.'
    });
    return;
  }

  res.status(200).json({
    configured: true,
    checkoutReady: true,
    url: sessionResult.url,
    sessionId: sessionResult.sessionId,
    selectedPlan: {
      cycle: billingCycle,
      currency: validCurrency,
      price: officialPrice,
      priceId: resolvedPriceId
    }
  });
});

// Endpoint com validação criptográfica de assinatura de webhook do Stripe
app.post('/api/billing/webhook', async (req: AuthenticatedRequest, res: Response) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  const verification = verifyStripeSignature({
    rawBody: req.rawBody as Buffer,
    signatureHeader: typeof signature === 'string' ? signature : undefined,
    webhookSecret
  });

  if (!verification.valid) {
    res.status(400).json({ error: verification.reason || 'Assinatura Stripe inválida.' });
    return;
  }

  try {
    const event = JSON.parse((req.rawBody as Buffer).toString('utf8'));
    let result: any;
    await dbStore.transact((db: any) => {
      result = processStripeWebhookEvent(event, db);
    });

    res.status(200).json({ received: true, ...result });
  } catch (err) {
    res.status(400).json({ error: 'Erro ao interpretar e processar evento de webhook do Stripe.' });
  }
});

// ============================================================================
// INICIALIZAÇÃO DO SERVIDOR EXPRESS + VITE
// ============================================================================

export async function startServer() {
  const persistenceCheck = validatePersistenceEnvironment();
  if (!persistenceCheck.valid) {
    console.error(`[CRÍTICO] Inicialização bloqueada: ${persistenceCheck.error}`);
    throw new Error(persistenceCheck.error);
  }
  console.log(`[Persistência] Modo validado: ${persistenceCheck.mode}`);

  if (dbStore instanceof SupabaseSnapshotStore) {
    await dbStore.initialize();
    console.log('[Persistência] Estado inicial carregado do Supabase.');
  }

  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        watch: {
          ignored: ['**/data/**', '**/*.bak', '**/*.tmp', '**/backups/**', '**/*.json']
        }
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rotina Mágica rodando em http://localhost:${PORT} (ou http://0.0.0.0:${PORT})`);
  });
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule && process.env.NODE_ENV !== 'test') {
  startServer().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
