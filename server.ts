import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import Stripe from 'stripe';
import crypto from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { dbStore } from './server/store.ts';
import { getCountryFromRequestHeaders, getTrustedCountryFromRequestHeaders, getRegionalPricing, getRegionalStripePriceId } from './src/domain/region-pricing.ts';
import {
  AvatarId,
  ChildProfile,
  DAYS_OF_WEEK,
  DayOfWeek,
  FamilySnapshot,
  Mission,
  MISSION_CATEGORIES,
  MissionCategory,
  MissionCompletion,
  MissionFrequency,
  PLAN_CONFIGS,
  RedemptionStatus,
  Reward,
  RewardRedemption,
  StarTransaction,
  ThemeColor
} from './src/domain/types.ts';
import {
  calculateChildStarBalance,
  canActivateChildProfile,
  canActivateMission,
  evaluateRedemptionTransition,
  hasDuplicateCompletionForDate,
  hasStarRewardForCompletion,
  isValidCalendarDateKey,
  validateRewardRedemptionRequest
} from './src/domain/rules.ts';
import {
  buildRateLimitKeys,
  generatePasswordResetToken,
  hashResetToken,
  isValidEmailAddress,
  hashSecretSecure,
  needsSecretRehash,
  RateLimiter,
  sanitizeText,
  validatePasswordStrength,
  verifySecret
} from './src/domain/security.ts';
import {
  buildStripeCheckoutIdempotencyKey,
  isBillingCycle,
  isSafeStripeReturnUrl,
  isStripeTestSecret,
  isValidStripeIdempotencyKey,
  resolveStripeWebhookFamily,
  shouldApplyStripeEvent
} from './src/domain/billing.ts';

const app = express();

// Middleware de cabeçalhos de segurança HTTP (proteção contra MIME sniffing, Clickjacking seletivo, e XSS)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self'; upgrade-insecure-requests"
    );
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Use only trusted hosting-proxy country headers; never infer country from a raw IP client-side.
app.get('/api/region', (req: Request, res: Response) => {
  const country = getTrustedCountryFromRequestHeaders(req.headers as Record<string, string | string[] | undefined>);
  res.setHeader('Cache-Control', 'private, no-store');
  // Null keeps the browser on the same BRL fallback used by checkout when geo headers are absent.
  res.json({ country, pricing: country ? getRegionalPricing(country) : null });
});

// Rate Limiter para tentativas de login e registro (chave composta IP + e-mail contra negação de serviço e força bruta)
const loginRateLimiter = new RateLimiter(5, 60_000, 60_000);
// Rate limiter por IP para evitar criação automatizada de contas e abuso do envio de e-mails.
const ipRateLimiter = new RateLimiter(25, 60_000, 120_000);
const registrationRateLimiter = new RateLimiter(10, 60_000, 300_000);
const passwordResetRateLimiter = new RateLimiter(5, 60_000, 300_000);
// Limita tentativas de validar o PIN atual durante sua alteração nas configurações.
const parentPinChangeRateLimiter = new RateLimiter(5, 60_000, 60_000);

// Captura de rawBody para validação criptográfica de webhooks assinados do Stripe
app.use(
  express.json({
    limit: '1mb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      // Preserve the exact payload only for Stripe; retaining every JSON body duplicates
      // request memory unnecessarily and may keep unrelated personal data alive longer.
      if (req.originalUrl.split('?')[0] === '/api/billing/webhook') {
        req.rawBody = buf;
      }
    }
  })
);

interface AuthenticatedRequest extends Request {
  familyId?: string;
  rawBody?: Buffer;
}

const MAX_CHILD_PHOTO_DATA_URL_LENGTH = 180_000;

/** Only accept small, optimized raster data URLs. SVG and arbitrary external URLs are rejected. */
function validateChildPhotoDataUrl(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (
    typeof value !== 'string' ||
    value.length > MAX_CHILD_PHOTO_DATA_URL_LENGTH ||
    !/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    throw new Error('A foto deve ser JPG, PNG ou WebP otimizada e ter no máximo 130 KB. Remova a foto ou escolha outra imagem.');
  }
  return value;
}

function getTodayDateKey(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function buildFamilySnapshot(familyId: string): FamilySnapshot | null {
  return dbStore.read((db) => {
    const family = db.families.find((f) => f.id === familyId);
    if (!family) return null;

    const {
      passwordHash: _pw,
      parentPinHash: _pin,
      parentPinSalt: _salt,
      stripeCustomerId: _stripeCustomerId,
      stripeSubscriptionId: _stripeSubscriptionId,
      stripeLastEventCreated: _stripeLastEventCreated,
      ...safeFamily
    } = family;
    const planConfig = PLAN_CONFIGS[family.planTier] || PLAN_CONFIGS.free;

    return {
      family: safeFamily,
      planConfig,
      stripeConfigured: isStripeConfigured(),
      billingPortalAvailable: Boolean(family.stripeCustomerId),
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
  const session = dbStore.read((db) =>
    db.sessions.find((s) => s.token === token && new Date(s.expiresAt) > new Date())
  );

  if (!session) {
    res.status(401).json({ error: 'Sessão inválida ou expirada. Faça login novamente.' });
    return;
  }

  req.familyId = session.familyId;
  next();
}

// ============================================================================
// 4.1. AUTENTICAÇÃO, SESSÃO E RECUPERAÇÃO DE SENHA COM SALT ALEATÓRIO
// ============================================================================

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const registrationIp = req.socket.remoteAddress || 'unknown';
    const registrationCheck = registrationRateLimiter.check(registrationIp);
    if (!registrationCheck.allowed) {
      res.status(429).json({ error: `Muitas tentativas de cadastro. Aguarde ${registrationCheck.retryAfterSeconds || 300} segundos.` });
      return;
    }
    registrationRateLimiter.recordFailure(registrationIp);

    const {
      familyName,
      guardianName,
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
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!isValidEmailAddress(cleanEmail)) {
      res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
      return;
    }

    const pwdStrength = validatePasswordStrength(password);
    if (!pwdStrength.valid) {
      res.status(400).json({ error: pwdStrength.reason });
      return;
    }

    const pin = (parentPin || '').trim();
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

      const familyId = `fam-${crypto.randomUUID()}`;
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
          noticeVersion: typeof lgpdNoticeVersion === 'string' ? lgpdNoticeVersion : '2026-v1'
        },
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
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!isValidEmailAddress(cleanEmail) || typeof password !== 'string' || password.length === 0 || password.length > 256) {
      // Bound password input before scrypt verification to avoid wasting CPU on
      // oversized or malformed payloads. Keep the response generic for login.
      res.status(400).json({ error: 'Preencha seu e-mail e senha para entrar. A senha deve ter até 256 caracteres.' });
      return;
    }

    // Chave composta (IP + E-mail) para evitar que atacantes provoquem negação de serviço em contas legítimas
    // Não confiar diretamente em X-Forwarded-For: clientes podem falsificar
    // esse cabeçalho quando a aplicação não está atrás de proxy confiável.
    // Configure proxy confiável explicitamente antes de usar IP encaminhado.
    const clientIp = req.socket.remoteAddress || 'unknown';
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

    const result = await dbStore.transact((db): { token?: string; familyId?: string; error?: string } => {
      // Limpeza de sessões expiradas
      const nowIso = new Date().toISOString();
      db.sessions = db.sessions.filter((s) => s.expiresAt > nowIso);

      const family = db.families.find((f) => f.email.toLowerCase() === cleanEmail);
      if (!family || !verifySecret(password, family.passwordHash)) {
        loginRateLimiter.recordFailure(compositeKey);
        ipRateLimiter.recordFailure(ipKey);
        // Não lançar exceção dentro da transação: isso desfaria a contagem de tentativas.
        return { error: 'E-mail ou senha incorretos.' };
      }

      // Limpa apenas a chave composta desta conta/IP. Não zere o contador global
      // do IP com um login válido: isso permitiria contornar o limite compartilhado.
      loginRateLimiter.recordSuccess(compositeKey);

      // Migração automática transparente para scrypt com salt aleatório se hash era legado
      if (needsSecretRehash(family.passwordHash)) {
        family.passwordHash = hashSecretSecure(password);
      }

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
      db.sessions.push({ token, familyId: family.id, expiresAt });

      return { token, familyId: family.id };
    });

    if (result.error || !result.token || !result.familyId) {
      res.status(401).json({ error: result.error || 'Falha na autenticação.' });
      return;
    }

    const snapshot = buildFamilySnapshot(result.familyId);
    res.json({ token: result.token, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha na autenticação.';
    res.status(401).json({ error: message });
  }
});

app.post('/api/auth/demo-session', async (_req: Request, res: Response) => {
  if (process.env.NODE_ENV !== 'development' || process.env.ENABLE_DEMO_MODE !== 'true') {
    res.status(404).json({ error: 'A demonstração compartilhada está desativada. Habilite-a explicitamente apenas em desenvolvimento.' });
    return;
  }
  try {
    const result = await dbStore.transact((db) => {
      let demoFamily = db.families.find((f) => f.id === 'fam-oliveira-01');
      if (!demoFamily) {
        demoFamily = {
          id: 'fam-oliveira-01',
          familyName: 'Família Oliveira',
          guardianName: 'Mariana Oliveira',
          email: 'familia.oliveira@exemplo.com.br',
          passwordHash: hashSecretSecure('Rotina123!'),
          parentPinHash: hashSecretSecure('1234'),
          parentPinAttempts: 0,
          planTier: 'free',
          stripeSubscriptionStatus: 'inactive',
          createdAt: new Date().toISOString()
        };
        db.families.push(demoFamily);
      }
      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
      db.sessions.push({ token, familyId: demoFamily.id, expiresAt });
      return { token, familyId: demoFamily.id };
    });

    const snapshot = buildFamilySnapshot(result.familyId);
    res.json({ token: result.token, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao iniciar sessão demonstrativa.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.slice('Bearer '.length).trim();
  await dbStore.transact((db) => {
    db.sessions = db.sessions.filter((s) => s.token !== token);
  });
  res.json({ ok: true });
});

// Fluxo seguro de recuperação de senha com tokens de uso único e prazo de expiração (15 min)
app.post('/api/auth/request-password-reset', async (req: Request, res: Response) => {
  try {
    const resetIp = req.socket.remoteAddress || 'unknown';
    const resetCheck = passwordResetRateLimiter.check(resetIp);
    if (!resetCheck.allowed) {
      res.status(429).json({ ok: false, message: 'Muitas solicitações de recuperação. Aguarde alguns minutos antes de tentar novamente.' });
      return;
    }
    passwordResetRateLimiter.recordFailure(resetIp);

    const allowDevTokens =
      process.env.NODE_ENV === 'development' &&
      process.env.ENABLE_DEV_RESET_TOKENS === 'true';
    const resendApiKey = process.env.RESEND_API_KEY;
    const emailFrom = process.env.EMAIL_FROM;

    // Fail closed: nunca criar tokens inacessíveis nem afirmar que um e-mail foi enviado.
    // A exceção é o fluxo local explicitamente habilitado para desenvolvimento.
    if (!allowDevTokens && (!resendApiKey || !emailFrom)) {
      res.status(503).json({
        ok: false,
        message: 'A recuperação por e-mail ainda não está configurada neste ambiente. Entre em contato com o suporte.'
      });
      return;
    }

    const { email } = req.body as { email?: string };
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const genericResponse = {
      ok: true,
      message: 'Se este e-mail estiver cadastrado, as instruções seguras de recuperação foram enviadas.'
    };

    if (!isValidEmailAddress(cleanEmail)) {
      res.json(genericResponse);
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

    if (resetTokenData && allowDevTokens) {
      res.json({ ...genericResponse, devResetToken: resetTokenData.token });
      return;
    }

    if (resetTokenData && resendApiKey && emailFrom) {
      const emailResponse = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: emailFrom,
          to: [resetTokenData.email],
          subject: 'Redefinir senha do Rotina Mágica',
          text: [
            'Recebemos uma solicitação para redefinir a senha da sua conta Rotina Mágica.',
            '',
            `Seu token de recuperação é: ${resetTokenData.token}`,
            '',
            'O token expira em 15 minutos e pode ser usado uma única vez.',
            'Se você não solicitou esta alteração, ignore esta mensagem.'
          ].join('\n')
        })
      }).catch(() => null);

      if (!emailResponse || !emailResponse.ok) {
        // Invalida o token que não chegou ao destinatário; a remoção é limitada
        // ao hash e à família desta solicitação, sem expor o token em logs.
        await dbStore.transact((db) => {
          db.passwordResetTokens = db.passwordResetTokens.filter(
            (record) => !(record.familyId === resetTokenData.familyId && record.tokenHash === resetTokenData.tokenHash)
          );
        });
        // Não registrar token nem endereço completo em logs.
        console.error('Falha no provedor de e-mail de recuperação:', emailResponse?.status ?? 'network-error');
        res.status(503).json({
          ok: false,
          message: 'Não foi possível enviar a recuperação agora. Tente novamente mais tarde.'
        });
        return;
      }
    }

    res.json(genericResponse);
  } catch {
    res.status(500).json({ error: 'Erro ao processar solicitação de recuperação de senha.' });
  }
});
app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
  try {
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

    const tokenHash = hashResetToken(token);

    await dbStore.transact((db) => {
      const record = db.passwordResetTokens.find(
        (t) => t.tokenHash === tokenHash && !t.used && new Date(t.expiresAt) > new Date()
      );
      if (!record) {
        throw new Error('Token de recuperação expirado ou já utilizado. Solicite um novo link.');
      }

      const family = db.families.find((f) => f.id === record.familyId);
      if (!family) {
        throw new Error('Conta familiar associada não encontrada.');
      }
      family.passwordHash = hashSecretSecure(newPassword!);
      record.used = true;

      // Invalida sessões ativas da família para forçar novo login com a nova senha
      db.sessions = db.sessions.filter((s) => s.familyId !== family.id);
    });

    res.json({ ok: true, message: 'Senha atualizada com sucesso. Faça login com a nova senha.' });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Falha ao redefinir senha.' });
  }
});

// Validação parental de PIN com limitação progressiva contra força bruta
app.post('/api/auth/verify-pin', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { pin } = req.body as { pin?: string };
  const familyId = req.familyId!;

  const cleanPin = typeof pin === 'string' ? pin.trim() : '';
  if (!/^\d{4}$/.test(cleanPin)) {
    res.status(400).json({ error: 'O PIN parental deve conter exatamente 4 dígitos numéricos.' });
    return;
  }

  try {
    const outcome = await dbStore.transact((db): { error?: string } => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) return { error: 'Família não encontrada.' };
      if (fam.parentPinResetRequired) {
        return { error: 'Por segurança, defina um novo PIN nas configurações da família antes de entrar no painel dos responsáveis.' };
      }

      const now = Date.now();
      if (fam.parentPinLockedUntil && new Date(fam.parentPinLockedUntil).getTime() > now) {
        const remainingSeconds = Math.ceil(
          (new Date(fam.parentPinLockedUntil).getTime() - now) / 1000
        );
        return {
          error: `PIN bloqueado temporariamente por excesso de tentativas. Aguarde ${remainingSeconds} segundo(s).`
        };
      }

      const isMatch = verifySecret(cleanPin, fam.parentPinHash);
      if (!isMatch) {
        const attempts = (fam.parentPinAttempts || 0) + 1;
        fam.parentPinAttempts = attempts;

        if (attempts >= 5) {
          fam.parentPinLockedUntil = new Date(now + 60000).toISOString();
          fam.parentPinAttempts = 0;
          return { error: 'PIN incorreto. Limite de tentativas atingido. Bloqueado por 60 segundos.' };
        }

        // Retornar erro após a transação permitir que a contagem seja persistida.
        return { error: `PIN incorreto. Tentativa ${attempts} de 5.` };
      }

      fam.parentPinAttempts = 0;
      fam.parentPinLockedUntil = undefined;
      if (needsSecretRehash(fam.parentPinHash)) {
        fam.parentPinHash = hashSecretSecure(cleanPin);
      }
      return {};
    });

    if (outcome.error) {
      res.status(403).json({ error: outcome.error });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(403).json({ error: err instanceof Error ? err.message : 'Acesso parental negado.' });
  }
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

app.patch('/api/family/settings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { familyName, guardianName, currentPin, newPin } = req.body as Record<string, string>;

    const safeFamilyName = sanitizeText(familyName || '', 100);
    const safeGuardianName = sanitizeText(guardianName || '', 100);

    if (newPin) {
      const pinChangeCheck = parentPinChangeRateLimiter.check(familyId);
      if (!pinChangeCheck.allowed) {
        res.status(429).json({
          error: `Muitas tentativas para alterar o PIN. Aguarde ${pinChangeCheck.retryAfterSeconds || 60} segundo(s) antes de tentar novamente.`
        });
        return;
      }
    }

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      if (safeFamilyName.length >= 2) {
        fam.familyName = safeFamilyName;
      }
      if (safeGuardianName.length >= 2) {
        fam.guardianName = safeGuardianName;
      }
      if (newPin) {
        if (!fam.parentPinResetRequired &&
            (!currentPin || !verifySecret(currentPin.trim(), fam.parentPinHash))) {
          parentPinChangeRateLimiter.recordFailure(familyId);
          throw new Error('Para alterar o PIN, informe o PIN atual correto.');
        }
        if (!/^\d{4}$/.test(newPin.trim())) {
          throw new Error('O novo PIN parental deve conter exatamente 4 dígitos numéricos.');
        }
        parentPinChangeRateLimiter.recordSuccess(familyId);
        fam.parentPinHash = hashSecretSecure(newPin.trim());
        fam.parentPinResetRequired = false;
        fam.parentPinAttempts = 0;
        fam.parentPinLockedUntil = undefined;
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar configurações.' });
  }
});

// Portabilidade e Exportação Completa de Dados Familiares (LGPD Art. 18 / GDPR)
app.get('/api/family/export', requireAuth, (req: AuthenticatedRequest, res: Response) => {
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
app.delete('/api/family/account', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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

app.post('/api/children', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { name, birthDate, avatarId, themeColor, photoDataUrl } = req.body as {
      name?: string;
      birthDate?: string;
      avatarId?: AvatarId;
      themeColor?: ThemeColor;
      photoDataUrl?: unknown;
    };
    const safePhotoDataUrl = validateChildPhotoDataUrl(photoDataUrl);

    const safeName = sanitizeText(name || '', 60);
    const validAvatarIds: AvatarId[] = ['fox', 'owl', 'bear', 'bunny', 'lion', 'astro'];
    const validThemeColors: ThemeColor[] = ['amber', 'sky', 'emerald', 'rose', 'violet'];
    if (avatarId !== undefined && !validAvatarIds.includes(avatarId)) {
      res.status(400).json({ error: 'Avatar infantil inválido.' });
      return;
    }
    if (themeColor !== undefined && !validThemeColors.includes(themeColor)) {
      res.status(400).json({ error: 'Cor de tema inválida.' });
      return;
    }
    if (birthDate !== undefined && birthDate !== '' && typeof birthDate !== 'string') {
      res.status(400).json({ error: 'A data de nascimento deve ser um texto no formato AAAA-MM-DD.' });
      return;
    }
    if (!safeName || safeName.length < 2) {
      res.status(400).json({ error: 'Informe o nome ou apelido da criança (mínimo de 2 letras).' });
      return;
    }
    if (birthDate) {
      const today = getTodayDateKey();
      if (!isValidCalendarDateKey(birthDate) || birthDate > today) {
        res.status(400).json({ error: 'Informe uma data de nascimento válida, no formato AAAA-MM-DD, que não seja futura.' });
        return;
      }
    }

    await dbStore.transact((db) => {
      const fam = db.families.find((f) => f.id === familyId);
      if (!fam) throw new Error('Família não encontrada.');

      const limitCheck = canActivateChildProfile(db.children, familyId, fam.planTier);
      if (!limitCheck.allowed) {
        throw new Error(limitCheck.reason);
      }

      const newChild: ChildProfile = {
        id: `child-${crypto.randomUUID()}`,
        familyId,
        name: safeName,
        birthDate: birthDate ? birthDate.trim() : undefined,
        photoDataUrl: safePhotoDataUrl,
        avatarId: avatarId || 'fox',
        themeColor: themeColor || 'amber',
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

app.patch('/api/children/:childId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { childId } = req.params;
    const { name, birthDate, avatarId, themeColor, status, photoDataUrl } = req.body as Partial<ChildProfile>;
    const safePhotoDataUrl = photoDataUrl === undefined ? undefined : validateChildPhotoDataUrl(photoDataUrl);
    const validAvatarIds: AvatarId[] = ['fox', 'owl', 'bear', 'bunny', 'lion', 'astro'];
    const validThemeColors: ThemeColor[] = ['amber', 'sky', 'emerald', 'rose', 'violet'];
    if (avatarId !== undefined && !validAvatarIds.includes(avatarId)) {
      res.status(400).json({ error: 'Avatar infantil inválido.' });
      return;
    }
    if (themeColor !== undefined && !validThemeColors.includes(themeColor)) {
      res.status(400).json({ error: 'Cor de tema inválida.' });
      return;
    }
    if (birthDate !== undefined && birthDate !== '' && typeof birthDate !== 'string') {
      res.status(400).json({ error: 'A data de nascimento deve ser um texto no formato AAAA-MM-DD.' });
      return;
    }
    if (status !== undefined && status !== 'active' && status !== 'archived') {
      res.status(400).json({ error: 'Status do perfil infantil inválido.' });
      return;
    }
    if (birthDate !== undefined && birthDate !== '') {
      const today = getTodayDateKey();
      if (!isValidCalendarDateKey(birthDate) || birthDate > today) {
        res.status(400).json({ error: 'Informe uma data de nascimento válida, no formato AAAA-MM-DD, que não seja futura.' });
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
      if (birthDate !== undefined) {
        child.birthDate = birthDate ? birthDate.trim() : undefined;
      }
      if (avatarId) child.avatarId = avatarId;
      if (themeColor) child.themeColor = themeColor;
      if (photoDataUrl !== undefined) child.photoDataUrl = safePhotoDataUrl;
      if (status === 'active' || status === 'archived') {
        child.status = status;
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar perfil infantil.' });
  }
});

// ============================================================================
// 4.3. ROTINAS E MISSÕES
// ============================================================================

app.post('/api/missions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
    if (!Number.isSafeInteger(stars) || stars < 1 || stars > 100) {
      res.status(400).json({ error: 'A quantidade de estrelas deve ser um número inteiro entre 1 e 100.' });
      return;
    }

    const validDayCodes = new Set(DAYS_OF_WEEK.map((day) => day.id));
    if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0 ||
        !daysOfWeek.every((day) => validDayCodes.has(day)) ||
        new Set(daysOfWeek).size !== daysOfWeek.length) {
      res.status(400).json({ error: 'Selecione dias da semana válidos, sem duplicações.' });
      return;
    }

    if (category !== undefined && !MISSION_CATEGORIES.includes(category)) {
      res.status(400).json({ error: 'Categoria de missão inválida.' });
      return;
    }
    if (scheduledTime !== undefined && scheduledTime !== '' &&
        (typeof scheduledTime !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime))) {
      res.status(400).json({ error: 'Horário inválido. Use o formato HH:MM.' });
      return;
    }
    if (frequency !== undefined && !['daily', 'weekly', 'once'].includes(frequency)) {
      res.status(400).json({ error: 'Frequência de missão inválida.' });
      return;
    }
    if (requiresApproval !== undefined && typeof requiresApproval !== 'boolean') {
      res.status(400).json({ error: 'A aprovação obrigatória deve ser booleana.' });
      return;
    }
    const validCategory: MissionCategory = category || 'Personalizadas';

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
        id: `mis-${crypto.randomUUID()}`,
        familyId,
        childId: childId || 'all',
        title: safeTitle,
        description: safeDescription,
        category: validCategory,
        icon: icon || 'sparkles',
        starsReward: stars,
        daysOfWeek,
        scheduledTime: scheduledTime ? scheduledTime.trim() : undefined,
        frequency: frequency || 'daily',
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

app.patch('/api/missions/:missionId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
      if (updates.category !== undefined) {
        if (!MISSION_CATEGORIES.includes(updates.category)) {
          throw new Error('Categoria de missão inválida.');
        }
        mission.category = updates.category;
      }
      if (typeof updates.icon === 'string') {
        mission.icon = updates.icon;
      }
      if (updates.starsReward !== undefined) {
        const stars = Number(updates.starsReward);
        if (!Number.isSafeInteger(stars) || stars < 1 || stars > 100) {
          throw new Error('A recompensa deve ser um número inteiro entre 1 e 100 estrelas.');
        }
        mission.starsReward = stars;
      }
      if (updates.daysOfWeek !== undefined) {
        const validDayCodes = new Set(DAYS_OF_WEEK.map((day) => day.id));
        if (!Array.isArray(updates.daysOfWeek) || updates.daysOfWeek.length === 0 ||
            !updates.daysOfWeek.every((day) => validDayCodes.has(day)) ||
            new Set(updates.daysOfWeek).size !== updates.daysOfWeek.length) {
          throw new Error('Selecione dias da semana válidos, sem duplicações.');
        }
        mission.daysOfWeek = updates.daysOfWeek;
      }
      if (updates.scheduledTime !== undefined) {
        if (updates.scheduledTime !== '' && updates.scheduledTime !== undefined &&
            (typeof updates.scheduledTime !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(updates.scheduledTime))) {
          throw new Error('Horário inválido. Use o formato HH:MM.');
        }
        mission.scheduledTime = updates.scheduledTime ? updates.scheduledTime.trim() : undefined;
      }
      if (updates.frequency !== undefined) {
        if (!['daily', 'weekly', 'once'].includes(updates.frequency)) {
          throw new Error('Frequência de missão inválida.');
        }
        mission.frequency = updates.frequency;
      }
      if (typeof updates.requiresApproval === 'boolean') {
        mission.requiresApproval = updates.requiresApproval;
      }
      if (updates.childId !== undefined) {
        if (updates.childId !== 'all') {
          const ownsChild = db.children.some((child) => child.id === updates.childId && child.familyId === familyId);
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

// ============================================================================
// 4.4. CONCLUSÃO DE MISSÕES E TRANSAÇÕES ATÔMICAS DE ESTRELAS
// ============================================================================

app.post('/api/missions/:missionId/complete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { missionId } = req.params;
    const { childId, dateKey } = req.body as { childId?: string; dateKey?: string };
    const targetDate = getTodayDateKey();

    // A data é determinada pelo servidor no fuso operacional do produto.
    // Não permitir que o cliente escolha datas passadas/futuras para repetir recompensas.
    if (dateKey !== undefined && dateKey !== targetDate) {
      res.status(400).json({ error: 'A missão só pode ser concluída na data atual.' });
      return;
    }

    if (!childId) {
      res.status(400).json({ error: 'Selecione qual criança está concluindo a missão.' });
      return;
    }

    await dbStore.transact((db) => {
      const mission = db.missions.find((m) => m.id === missionId && m.familyId === familyId);
      if (!mission) {        throw new Error('Missão não encontrada.');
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

      if (hasDuplicateCompletionForDate(db.completions, mission.id, child.id, targetDate)) {
        throw new Error('Esta missão já foi concluída hoje! Não é possível ganhar estrelas duplicadas.');
      }

      const now = new Date().toISOString();
      const completionId = `comp-${crypto.randomUUID()}`;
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
        reviewedAt: initialStatus === 'approved' ? now : undefined
      };

      db.completions.push(completion);

      if (initialStatus === 'approved' && !hasStarRewardForCompletion(db.transactions, completionId)) {
        const tx: StarTransaction = {
          id: `tx-${crypto.randomUUID()}`,
          familyId,
          childId: child.id,
          type: 'mission_reward',
          amount: mission.starsReward,
          description: `Missão concluída: ${mission.title}`,
          referenceId: completionId,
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

app.post('/api/completions/:completionId/review', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
          id: `tx-${crypto.randomUUID()}`,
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

// ============================================================================
// 4.5. RECOMPENSAS E RESGATES
// ============================================================================

app.post('/api/rewards', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
    if (!Number.isSafeInteger(cost) || cost < 1 || cost > 1000) {
      res.status(400).json({ error: 'O custo da recompensa deve ser um número inteiro entre 1 e 1000 estrelas.' });
      return;
    }

    const limit = redemptionLimit === undefined || redemptionLimit === null
      ? undefined
      : Number(redemptionLimit);
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0 || limit > 100000)) {
      res.status(400).json({ error: 'O limite de resgates deve ser um número inteiro entre 0 e 100000.' });
      return;
    }

    await dbStore.transact((db) => {
      const targetChildId = authorizedChildId || 'all';
      if (targetChildId !== 'all' && !db.children.some((child) => child.id === targetChildId && child.familyId === familyId)) {
        throw new Error('Perfil infantil inválido para esta família.');
      }

      const reward: Reward = {
        id: `rew-${crypto.randomUUID()}`,
        familyId,
        authorizedChildId: targetChildId,
        title: safeTitle,
        description: safeDescription,
        icon: icon || 'gift',
        costStars: Math.round(cost),
        available: true,
        redemptionLimit: limit && limit > 0 ? limit : undefined,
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

app.patch('/api/rewards/:rewardId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { rewardId } = req.params;
    const updates = req.body as Partial<Reward>;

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
        reward.icon = updates.icon;
      }
      if (updates.costStars !== undefined) {
        const cost = Number(updates.costStars);
        if (!Number.isSafeInteger(cost) || cost < 1 || cost > 1000) {
          throw new Error('O custo em estrelas deve ser um número inteiro entre 1 e 1000.');
        }
        reward.costStars = cost;
      }
      if (updates.authorizedChildId !== undefined) {
        if (updates.authorizedChildId !== 'all' && !db.children.some((child) => child.id === updates.authorizedChildId && child.familyId === familyId)) {
          throw new Error('Perfil infantil inválido para esta família.');
        }
        reward.authorizedChildId = updates.authorizedChildId;
      }
      if (typeof updates.available === 'boolean') {
        reward.available = updates.available;
      }
    });

    res.json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao atualizar recompensa.' });
  }
});

app.post('/api/rewards/:rewardId/redeem', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const { rewardId } = req.params;
    const { childId } = req.body as { childId?: string };

    if (!childId) {
      res.status(400).json({ error: 'Selecione a criança para solicitar o resgate.' });
      return;
    }

    await dbStore.transact((db) => {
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
      const redemptionId = `red-${crypto.randomUUID()}`;

      const redemption: RewardRedemption = {
        id: redemptionId,
        familyId,
        rewardId: reward.id,
        childId: child.id,
        rewardTitle: reward.title,
        costStars: reward.costStars,
        status: 'requested',
        requestedAt: now,
        updatedAt: now
      };

      db.redemptions.push(redemption);
      reward.redemptionsCount += 1;

      const debitTx: StarTransaction = {
        id: `tx-${crypto.randomUUID()}`,
        familyId,
        childId: child.id,
        type: 'reward_redemption',
        amount: -reward.costStars,
        description: `Solicitação de resgate: ${reward.title}`,
        referenceId: redemptionId,
        createdAt: now
      };

      db.transactions.push(debitTx);
    });

    res.status(201).json({ snapshot: buildFamilySnapshot(familyId) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Erro ao solicitar resgate.' });
  }
});

app.post('/api/redemptions/:redemptionId/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
            id: `tx-${crypto.randomUUID()}`,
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
// 5. PLANOS E MONETIZAÇÃO STRIPE
// ============================================================================

function getStripeClient(): Stripe | null {
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  // Durante a homologação, bloquear explicitamente chaves live.
  if (!isStripeTestSecret(secret)) return null;
  return new Stripe(secret);
}

function isStripeConfigured(): boolean {
  const hasAnyRegionalPrice = ['BR', 'PT', 'US'].some((country) =>
    (['monthly', 'yearly'] as const).some((cycle) =>
      Boolean(getRegionalStripePriceId(country, cycle, process.env))
    )
  );
  return Boolean(
    getStripeClient() &&
    process.env.STRIPE_WEBHOOK_SECRET?.trim().startsWith('whsec_') &&
    hasAnyRegionalPrice
  );
}

function stripeSubscriptionStatus(status: Stripe.Subscription.Status): 'inactive' | 'active' | 'past_due' | 'canceled' {
  if (status === 'active' || status === 'trialing') return 'active';
  if (status === 'past_due' || status === 'unpaid' || status === 'incomplete') return 'past_due';
  if (status === 'canceled' || status === 'incomplete_expired') return 'canceled';
  return 'inactive';
}

app.post('/api/billing/checkout-session', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const cycle = req.body?.cycle;
  if (!isBillingCycle(cycle)) {
    res.status(400).json({ configured: false, error: 'Ciclo de cobrança inválido. Escolha mensal ou anual.' });
    return;
  }
  const billingCycle = cycle;
  const requestIdempotencyKey = req.body?.idempotencyKey;
  if (!isValidStripeIdempotencyKey(requestIdempotencyKey)) {
    res.status(400).json({ configured: false, error: 'Chave de idempotência inválida. Tente novamente.' });
    return;
  }
  // Resolve currency and Price ID on the server from trusted hosting headers.
  // Ignore any client-provided currency/price ID to prevent price tampering.
  const country = getCountryFromRequestHeaders(req.headers as Record<string, string | string[] | undefined>);
  const regionalPricing = getRegionalPricing(country);
  const priceId = getRegionalStripePriceId(country, billingCycle, process.env);
  const stripe = getStripeClient();
  const webhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim().startsWith('whsec_'));

  // Never start a paid checkout unless the signed webhook can update entitlements.
  // Otherwise a family could pay successfully while the app remains unaware of the subscription.
  if (!stripe || !webhookConfigured || !priceId?.startsWith('price_')) {
    res.status(200).json({
      configured: false,
      error: 'Stripe não configurado integralmente para homologação. O plano gratuito continua disponível e nenhuma cobrança foi simulada.',
      missingEnvVars: [
        ...(!stripe ? ['STRIPE_SECRET_KEY (sk_test_)'] : []),
        ...(!webhookConfigured ? ['STRIPE_WEBHOOK_SECRET'] : []),
        ...(!priceId?.startsWith('price_') ? [`STRIPE_PRICE_${regionalPricing.currency === 'BRL' ? 'BR' : regionalPricing.currency}_${billingCycle === 'yearly' ? 'YEARLY' : 'MONTHLY'}_ID`] : [])
      ],
      selectedPlan: {
        cycle: billingCycle,
        currency: regionalPricing.currency,
        price: billingCycle === 'yearly' ? regionalPricing.yearly : regionalPricing.monthly
      }
    });
    return;
  }

  try {
    const family = dbStore.read((db) => db.families.find((item) => item.id === req.familyId));
    if (!family) {
      res.status(401).json({ configured: false, error: 'Conta familiar não encontrada.' });
      return;
    }
    if (family.stripeSubscriptionId && ['active', 'past_due'].includes(family.stripeSubscriptionStatus || '')) {
      res.status(409).json({
        configured: false,
        error: family.stripeSubscriptionStatus === 'active'
          ? 'Sua família já possui uma assinatura ativa. Use Gerenciar assinatura para alterar pagamento ou cancelamento.'
          : 'Sua assinatura possui pagamento pendente. Use Gerenciar assinatura para atualizar a forma de pagamento.'
      });
      return;
    }

    // Validate local configuration before making Stripe API calls or creating a remote customer.
    const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const successUrl = process.env.STRIPE_SUCCESS_URL || `${appUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = process.env.STRIPE_CANCEL_URL || `${appUrl}/billing/cancelled`;
    if (!isSafeStripeReturnUrl(successUrl, appUrl, process.env.NODE_ENV)
      || !isSafeStripeReturnUrl(cancelUrl, appUrl, process.env.NODE_ENV)) {
      res.status(503).json({
        configured: false,
        error: 'As URLs de retorno do Stripe precisam usar a mesma origem da aplicação e HTTPS em produção.',
        missingEnvVars: ['APP_URL', 'STRIPE_SUCCESS_URL', 'STRIPE_CANCEL_URL']
      });
      return;
    }

    let customerId = family.stripeCustomerId;
    if (customerId) {
      try {
        const customer = await stripe.customers.retrieve(customerId);
        if ('deleted' in customer && customer.deleted) customerId = undefined;
      } catch (error) {
        // Never create a replacement customer when retrieval may have failed transiently.
        console.error('Falha ao verificar cliente Stripe existente:', error instanceof Error ? error.message : 'erro desconhecido');
        res.status(502).json({
          configured: false,
          error: 'Não foi possível verificar o cliente de cobrança. Tente novamente mais tarde.'
        });
        return;
      }
    }
    if (!customerId) {
      const customer = await stripe.customers.create({
        email: family.email,
        name: family.guardianName,
        metadata: { familyId: family.id }
      }, { idempotencyKey: `rotina-magica-customer-${family.id}` });
      customerId = customer.id;
      await dbStore.transact((db) => {
        const current = db.families.find((item) => item.id === family.id);
        if (current) current.stripeCustomerId = customer.id;
      });
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: family.id,
      metadata: { familyId: family.id, billingCycle },
      subscription_data: { metadata: { familyId: family.id, billingCycle } },
      success_url: successUrl,
      cancel_url: cancelUrl
    }, {
      idempotencyKey: buildStripeCheckoutIdempotencyKey(family.id, billingCycle, requestIdempotencyKey)
    });

    if (!session.url) {
      res.status(502).json({ configured: false, error: 'O Stripe não retornou uma URL de checkout.' });
      return;
    }
    res.json({ configured: true, url: session.url, sessionId: session.id });
  } catch (error) {
    console.error('Falha ao criar sessão de checkout Stripe:', error instanceof Error ? error.message : 'erro desconhecido');
    res.status(502).json({ configured: false, error: 'Não foi possível iniciar o checkout. Tente novamente mais tarde.' });
  }
});

app.post('/api/billing/customer-portal', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const stripe = getStripeClient();
  if (!stripe) {
    res.status(503).json({ configured: false, error: 'Stripe Portal indisponível: configure uma chave de teste.' });
    return;
  }
  const family = dbStore.read((db) => db.families.find((item) => item.id === req.familyId));
  if (!family) {
    res.status(401).json({ configured: false, error: 'Conta familiar não encontrada.' });
    return;
  }
  if (!family.stripeCustomerId) {
    res.status(409).json({ configured: false, error: 'Ainda não existe cliente Stripe para esta família.' });
    return;
  }

  const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\\/$/, '');
  const returnUrl = `${appUrl}/billing/manage`;
  if (!isSafeStripeReturnUrl(returnUrl, appUrl, process.env.NODE_ENV)) {
    res.status(503).json({ configured: false, error: 'Configure APP_URL com a origem pública HTTPS da aplicação.' });
    return;
  }

  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer: family.stripeCustomerId,
      return_url: returnUrl
    });
    if (!portal.url) {
      res.status(502).json({ configured: false, error: 'O Stripe não retornou uma URL do portal de cobrança.' });
      return;
    }
    res.json({ configured: true, url: portal.url });
  } catch {
    res.status(502).json({ configured: false, error: 'Não foi possível abrir o portal de cobrança. Verifique a configuração do Customer Portal no Stripe.' });
  }
});

function getInvoiceSubscriptionId(invoice: Record<string, any>): string | undefined {
  if (typeof invoice.subscription === 'string') return invoice.subscription;
  if (typeof invoice.subscription?.id === 'string') return invoice.subscription.id;
  const nested = invoice.parent?.subscription_details?.subscription;
  if (typeof nested === 'string') return nested;
  if (typeof nested?.id === 'string') return nested.id;
  return undefined;
}

// Webhook só processa eventos com assinatura válida; eventos repetidos são ignorados.
app.post('/api/billing/webhook', async (req: AuthenticatedRequest, res: Response) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripe = getStripeClient();
  if (!stripe || !webhookSecret?.startsWith('whsec_') || typeof signature !== 'string' || !req.rawBody) {
    res.status(503).json({ received: false, error: 'Webhook Stripe não está configurado para homologação.' });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.rawBody, signature, webhookSecret);
  } catch {
    res.status(400).json({ received: false, error: 'Assinatura do webhook inválida.' });
    return;
  }

  try {
    await dbStore.transact((db) => {
      const processed = db.processedStripeEventIds ?? (db.processedStripeEventIds = []);
      if (processed.includes(event.id)) return;

      const object = event.data.object as unknown as Record<string, any>;
      const metadataFamilyId = typeof object.metadata?.familyId === 'string' ? object.metadata.familyId : undefined;
      const customerId = typeof object.customer === 'string' ? object.customer : object.customer?.id;
      const family = resolveStripeWebhookFamily(db.families, metadataFamilyId, customerId);
      const isSubscriptionEvent = event.type.startsWith('customer.subscription.');
      const isInvoiceEvent = event.type === 'invoice.paid' || event.type === 'invoice.payment_failed';
      const eventCreated = typeof event.created === 'number' && Number.isFinite(event.created) ? event.created : 0;

      if (family && isSubscriptionEvent) {
        const subscription = object as unknown as Stripe.Subscription;
        if (shouldApplyStripeEvent(family.stripeLastEventCreated ?? 0, eventCreated)) {
          family.stripeSubscriptionId = subscription.id;
          family.stripeSubscriptionStatus = stripeSubscriptionStatus(subscription.status);
          family.planTier = family.stripeSubscriptionStatus === 'active' ? 'premium' : 'free';
          family.stripeLastEventCreated = eventCreated;
        } else if (!family.stripeSubscriptionId && subscription.id) {
          // An older event may still supply the ID when an invoice event arrived first,
          // but it must never roll back newer subscription status.
          family.stripeSubscriptionId = subscription.id;
        }
      } else if (family && isInvoiceEvent
        && shouldApplyStripeEvent(family.stripeLastEventCreated ?? 0, eventCreated)) {
        const invoiceSubscriptionId = getInvoiceSubscriptionId(object);
        const belongsToCurrentSubscription = Boolean(invoiceSubscriptionId)
          && (!family.stripeSubscriptionId || invoiceSubscriptionId === family.stripeSubscriptionId);
        // A late invoice must not reactivate a canceled subscription.
        if (belongsToCurrentSubscription && family.stripeSubscriptionStatus !== 'canceled') {
          if (!family.stripeSubscriptionId && invoiceSubscriptionId) {
            family.stripeSubscriptionId = invoiceSubscriptionId;
          }
          if (event.type === 'invoice.paid') {
            family.stripeSubscriptionStatus = 'active';
            family.planTier = 'premium';
          } else {
            family.stripeSubscriptionStatus = 'past_due';
            family.planTier = 'free';
          }
        }
        // Record the event time even when the subscription is terminal, preventing
        // older events from being replayed as a newer state transition.
        family.stripeLastEventCreated = eventCreated;
      }

      processed.push(event.id);
      if (processed.length > 5000) processed.splice(0, processed.length - 5000);
    });
    res.json({ received: true });
  } catch (error) {
    console.error('Falha ao processar evento Stripe:', error instanceof Error ? error.message : 'erro desconhecido');
    res.status(500).json({ received: false, error: 'Falha interna ao processar evento.' });
  }
});

// Rotas API desconhecidas retornam JSON 404, nunca a página SPA com status 200.
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Rota da API não encontrada.' });
});

// ============================================================================
// INICIALIZAÇÃO DO SERVIDOR EXPRESS + VITE
// ============================================================================

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rotina Mágica rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();