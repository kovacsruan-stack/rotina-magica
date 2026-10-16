import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { dbStore } from './server/store.ts';
import {
  AvatarId,
  ChildProfile,
  DayOfWeek,
  Family,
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
  SupportedCurrency,
  ThemeColor
} from './src/domain/types.ts';
import { MISSION_TEMPLATES } from './src/domain/templates.ts';
import { reconcilePastDueEntitlement } from './src/domain/billing.ts';
import {
  calculateChildStarBalance,
  isValidBirthDate,
  isValidDaysOfWeek,
  canActivateChildProfile,
  canActivateMission,
  evaluateRedemptionTransition,
  hasDuplicateCompletionForDate,
  hasStarRewardForCompletion,
  getMissionDateKey,
  isMissionScheduledForToday,
  isMissionUnlockedAt,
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
  validatePasswordStrength,
  verifySecret
} from './src/domain/security.ts';

const app = express();

// Only trust forwarded client IPs when the deployment explicitly configures its proxy hop count.
// Never read X-Forwarded-For directly: clients can spoof that header when the proxy chain is not trusted.
const configuredTrustProxyHops = process.env.TRUST_PROXY_HOPS?.trim();
if (configuredTrustProxyHops) {
  const trustProxyHops = Number(configuredTrustProxyHops);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 5) {
    throw new Error('TRUST_PROXY_HOPS deve ser um inteiro entre 0 e 5.');
  }
  app.set('trust proxy', trustProxyHops);
}

// Middleware de cabeçalhos de segurança HTTP (proteção contra MIME sniffing, Clickjacking seletivo, e XSS)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Rate Limiter para tentativas de login e registro (chave composta IP + e-mail contra negação de serviço e força bruta)
const loginRateLimiter = new RateLimiter(5, 60_000, 60_000, 10_000);
// Traffic limiter applies even when login payloads omit credentials or contain invalid email values.
const loginRequestLimiter = new RateLimiter(60, 60_000, 60_000, 10_000);
// Rate Limiter amplo por IP contra ataques distribuídos de credential stuffing
const ipRateLimiter = new RateLimiter(25, 60_000, 120_000, 10_000);
// Count attempts per source IP to limit account creation and password-reset abuse.
const registrationRateLimiter = new RateLimiter(5, 15 * 60_000, 15 * 60_000, 10_000);
const passwordResetRequestLimiter = new RateLimiter(3, 15 * 60_000, 15 * 60_000, 10_000);
const passwordResetConfirmLimiter = new RateLimiter(10, 15 * 60_000, 15 * 60_000, 10_000);

const TTS_WINDOW_MS = 60_000;
const TTS_MAX_REQUESTS_PER_FAMILY = 20;
const TTS_MAX_TRACKED_FAMILIES = 10_000;
const ttsRequestWindows = new Map<string, { windowStartedAt: number; count: number }>();
let lastTtsWindowPruneAt = 0;

function pruneTtsRequestWindows(now: number, force = false): void {
  if (!force && now - lastTtsWindowPruneAt < 30_000) return;
  lastTtsWindowPruneAt = now;
  for (const [key, item] of ttsRequestWindows) {
    if (now - item.windowStartedAt >= TTS_WINDOW_MS) ttsRequestWindows.delete(key);
  }
}

function allowTtsRequest(familyId: string): boolean {
  const now = Date.now();
  pruneTtsRequestWindows(now);
  let window = ttsRequestWindows.get(familyId);

  if (window && now - window.windowStartedAt >= TTS_WINDOW_MS) {
    ttsRequestWindows.delete(familyId);
    window = undefined;
  }

  if (!window) {
    // Do not grow this process-local map without bound if many distinct accounts request TTS.
    if (ttsRequestWindows.size >= TTS_MAX_TRACKED_FAMILIES) {
      pruneTtsRequestWindows(now, true);
      if (ttsRequestWindows.size >= TTS_MAX_TRACKED_FAMILIES) return false;
    }
    ttsRequestWindows.set(familyId, { windowStartedAt: now, count: 1 });
    return true;
  }

  if (window.count >= TTS_MAX_REQUESTS_PER_FAMILY) return false;
  window.count += 1;
  return true;
}

// Captura de rawBody para validação criptográfica de webhooks assinados do Stripe
app.use(
  express.json({
    limit: '1mb',
    verify: (req: Request & { rawBody?: Buffer }, _res, buf) => {
      req.rawBody = buf;
    }
  })
);

interface AuthenticatedRequest extends Request {
  familyId?: string;
  memberId?: string;
  rawBody?: Buffer;
}

// Refresh the PostgreSQL snapshot before API handlers read it. Fail closed instead of serving stale account data.
app.use('/api', async (_req: Request, res: Response, next: NextFunction) => {
  // Family snapshots and child data must never be stored by shared or browser caches.
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  try {
    await dbStore.refresh();

    // Reconcile overdue Premium access on demand so a single past_due webhook cannot extend access indefinitely.
    const now = Date.now();
    const reconciliationNeeded = dbStore.read((db) =>
      db.families.some((family) =>
        family.stripeSubscriptionStatus === 'past_due' &&
        reconcilePastDueEntitlement({
          planTier: family.planTier,
          stripePastDueSince: family.stripePastDueSince
        }, now).changed
      )
    );

    if (reconciliationNeeded) {
      await dbStore.transact((db) => {
        for (const family of db.families) {
          if (family.stripeSubscriptionStatus !== 'past_due') continue;
          const entitlement = reconcilePastDueEntitlement({
            planTier: family.planTier,
            stripePastDueSince: family.stripePastDueSince
          }, now);
          family.planTier = entitlement.planTier;
          family.stripePastDueSince = entitlement.stripePastDueSince;
        }
      });
    }

    next();
  } catch (error) {
    console.error('[API] Falha ao atualizar/reconciliar o estado do banco:', error instanceof Error ? error.message : 'erro desconhecido');
    res.status(503).json({ error: 'O serviço está temporariamente indisponível. Tente novamente em instantes.' });
  }
});

function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRequestCountry(req: Request): string | undefined {
  // Geo headers are client-spoofable unless the hosting edge overwrites them.
  // Require explicit opt-in and a configured trusted proxy chain; otherwise use the BRL fallback.
  const geoHeadersEnabled = process.env.TRUST_GEOIP_HEADERS?.trim().toLowerCase() === 'true';
  const trustedProxyHops = Number(app.get('trust proxy') || 0);
  if (!geoHeadersEnabled || !Number.isInteger(trustedProxyHops) || trustedProxyHops < 1) {
    return undefined;
  }

  const cloudflareCountry = req.headers['cf-ipcountry'];
  const vercelCountry = req.headers['x-vercel-ip-country'];
  const rawCountry = typeof cloudflareCountry === 'string'
    ? cloudflareCountry
    : typeof vercelCountry === 'string'
      ? vercelCountry
      : '';
  const country = rawCountry.trim().toUpperCase();

  return /^[A-Z]{2}$/.test(country) ? country : undefined;
}

function getRequestCurrency(req: Request): SupportedCurrency {
  const country = getRequestCountry(req);
  // BRL is the explicit fallback when the hosting edge does not provide a trusted country code.
  if (!country || country === 'BR') return 'BRL';

  // Euro-area members (including Bulgaria, which adopted the euro on 1 January 2026),
  // plus Kosovo and Montenegro where the euro is used as the currency.
  const euroCountries = [
    'AT', 'BE', 'BG', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR',
    'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI',
    'ES', 'ME', 'XK'
  ];
  return euroCountries.includes(country) ? 'EUR' : 'USD';
}

function getStripePriceId(cycle: 'monthly' | 'yearly', currency: SupportedCurrency): string | undefined {
  const suffix = cycle === 'monthly' ? 'MONTHLY' : 'YEARLY';
  const regionalPrice = process.env[`STRIPE_PRICE_${suffix}_ID_${currency}`]?.trim();
  if (regionalPrice) return regionalPrice;

  // Backwards-compatible legacy price IDs are treated as BRL only.
  return currency === 'BRL' ? process.env[`STRIPE_PRICE_${suffix}_ID`]?.trim() || undefined : undefined;
}

function isStripeSecretAllowedForEnvironment(key?: string): key is string {
  if (!key || key.includes('ficticia')) return false;
  // Live keys are rejected outside production; test keys are rejected in production.
  if (process.env.NODE_ENV === 'production') return key.startsWith('sk_live_');
  return key.startsWith('sk_test_');
}

function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  const hasValidKey = isStripeSecretAllowedForEnvironment(key);
  const hasWebhookSecret = Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim());
  const hasCompletePriceSet = (['BRL', 'USD', 'EUR'] as SupportedCurrency[]).some(
    (currency) => getStripePriceId('monthly', currency) && getStripePriceId('yearly', currency)
  );
  return hasValidKey && hasWebhookSecret && hasCompletePriceSet;
}

function buildFamilySnapshot(familyId: string): FamilySnapshot | null {
  return dbStore.read((db) => {
    const family = db.families.find((f) => f.id === familyId);
    if (!family) return null;

    const {
      passwordHash: _pw,
      parentPinHash: _pin,
      parentPinSalt: _salt,
      parentPinAttempts: _pinAttempts,
      parentPinLockedUntil: _pinLockedUntil,
      stripeCustomerId: _stripeCustomerId,
      stripeSubscriptionId: _stripeSubscriptionId,
      stripePastDueSince: _stripePastDueSince,
      ...safeFamily
    } = family;
    const planConfig = PLAN_CONFIGS[family.planTier] || PLAN_CONFIGS.free;

    return {
      family: safeFamily,
      planConfig,
      stripeConfigured: isStripeConfigured(),
      children: db.children.filter((c) => c.familyId === familyId),
      missions: db.missions.filter((m) => m.familyId === familyId),
      completions: db.completions.filter((c) => c.familyId === familyId),
      transactions: db.transactions
        .filter((t) => t.familyId === familyId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      rewards: db.rewards.filter((r) => r.familyId === familyId),
      redemptions: db.redemptions
        .filter((r) => r.familyId === familyId)
        .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)),
      familyMembers: db.familyMembers
        .filter((member) => member.familyId === familyId && member.status === 'active')
        .map(({ passwordHash: _passwordHash, ...member }) => member)
    };
  });
}

function verifyFamilyParentPin(
  family: Family,
  cleanPin: string,
  now = Date.now()
): string | null {
  if (family.parentPinLockedUntil && new Date(family.parentPinLockedUntil).getTime() > now) {
    const remainingSeconds = Math.ceil(
      (new Date(family.parentPinLockedUntil).getTime() - now) / 1000
    );
    return `PIN bloqueado temporariamente por excesso de tentativas. Aguarde ${remainingSeconds} segundo(s).`;
  }

  if (!verifySecret(cleanPin, family.parentPinHash)) {
    const attempts = (family.parentPinAttempts || 0) + 1;
    family.parentPinAttempts = attempts;

    if (attempts >= 5) {
      family.parentPinLockedUntil = new Date(now + 60_000).toISOString();
      family.parentPinAttempts = 0;
      return 'PIN incorreto. Limite de tentativas atingido. Bloqueado por 60 segundos.';
    }

    return `PIN incorreto. Tentativa ${attempts} de 5.`;
  }

  family.parentPinAttempts = 0;
  family.parentPinLockedUntil = undefined;
  if (needsSecretRehash(family.parentPinHash)) {
    family.parentPinHash = hashSecretSecure(cleanPin);
  }
  return null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão expirada ou não autenticada. Faça login novamente.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const sessionContext = dbStore.read((db) => {
    const session = db.sessions.find(
      (item) => item.token === token && new Date(item.expiresAt) > new Date()
    );
    if (!session) return null;

    if (session.memberId) {
      const family = db.families.find((item) => item.id === session.familyId);
      const member = db.familyMembers.find(
        (item) =>
          item.id === session.memberId &&
          item.familyId === session.familyId &&
          item.status === 'active'
      );
      // Additional guardian accounts are a Premium entitlement; revocation or downgrade disables access immediately.
      if (!family || family.planTier !== 'premium' || !member) return null;
    }

    return session;
  });

  if (!sessionContext) {
    res.status(401).json({ error: 'Sessão inválida, revogada ou sem acesso ativo ao plano. Entre novamente ou confirme a assinatura.' });
    return;
  }

  req.familyId = sessionContext.familyId;
  req.memberId = sessionContext.memberId;
  next();
}

app.post('/api/tts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const apiKey = process.env.GOOGLE_CLOUD_TTS_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({ configured: false, error: 'A voz neural da Lumi ainda não está configurada.' });
    return;
  }

  const requestBody = req.body as { text?: unknown; lang?: unknown };
  if (
    typeof requestBody.text !== 'string' ||
    requestBody.text.trim().length === 0 ||
    requestBody.text.length > 500 ||
    (requestBody.lang !== 'pt-BR' && requestBody.lang !== 'en-US')
  ) {
    res.status(400).json({ configured: true, error: 'Texto de voz ou idioma inválido.' });
    return;
  }

  const familyId = req.familyId!;
  if (!allowTtsRequest(familyId)) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ configured: true, error: 'Muitas solicitações de voz. Tente novamente em um minuto.' });
    return;
  }

  const safeText = sanitizeText(requestBody.text, 450);
  if (!safeText) {
    res.status(400).json({ configured: true, error: 'O texto não contém conteúdo narrável.' });
    return;
  }

  const voice = requestBody.lang === 'pt-BR' ? 'pt-BR-Neural2-A' : 'en-US-Neural2-F';
  try {
    const ttsUrl = new URL('https://texttospeech.googleapis.com/v1/text:synthesize');
    const providerResponse = await fetch(ttsUrl, {
      method: 'POST',
      signal: AbortSignal.timeout(8_000),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey
      },
      body: JSON.stringify({
        input: { text: safeText },
        voice: { languageCode: requestBody.lang, name: voice },
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate: 0.94,
          pitch: 1.0,
          volumeGainDb: 0
        }
      })
    });

    const providerPayload = await providerResponse.json().catch(() => null) as {
      audioContent?: string;
      error?: { message?: string };
    } | null;

    if (
      !providerResponse.ok ||
      typeof providerPayload?.audioContent !== 'string' ||
      providerPayload.audioContent.length > 1_500_000
    ) {
      res.status(502).json({
        configured: true,
        error: 'A voz neural está temporariamente indisponível. Use a voz do dispositivo.'
      });
      return;
    }

    res.setHeader('Cache-Control', 'no-store, private');
    res.json({ configured: true, audioContent: providerPayload.audioContent, contentType: 'audio/mpeg' });
  } catch {
    res.status(502).json({
      configured: true,
      error: 'A voz neural está temporariamente indisponível. Use a voz do dispositivo.'
    });
  }
});

// ============================================================================
// 4.1. AUTENTICAÇÃO, SESSÃO E RECUPERAÇÃO DE SENHA COM SALT ALEATÓRIO
// ============================================================================

app.post('/api/auth/register', async (req: Request, res: Response) => {
  try {
    const registrationKey = `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
    const registrationCheck = registrationRateLimiter.check(registrationKey);
    if (!registrationCheck.allowed) {
      res.status(429).json({ error: `Muitas tentativas de cadastro. Aguarde ${registrationCheck.retryAfterSeconds} segundos.` });
      return;
    }
    // Count all attempts, including invalid and successful ones, to protect CPU and storage.
    registrationRateLimiter.recordFailure(registrationKey);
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
    const cleanEmail = typeof email === 'string' && email.length <= 254
      ? email.trim().toLowerCase()
      : '';
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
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
      if (
        db.families.some((family) => family.email.toLowerCase() === cleanEmail) ||
        db.familyMembers.some((member) => member.email.toLowerCase() === cleanEmail)
      ) {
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
          noticeVersion: typeof lgpdNoticeVersion === 'string' ? lgpdNoticeVersion : '2026-v1'
        },
        createdAt: now
      });

      // Inicializa o primeiro perfil infantil com nome informado ou acolhedor
      const childId = `child-${crypto.randomUUID().slice(0, 8)}`;
      const rawChildName = typeof childName === 'string' && childName.trim().length > 0
        ? childName.trim()
        : 'Meu Pequeno Campeão';
      const safeChildName = sanitizeText(rawChildName, 50);

      db.children.push({
        id: childId,
        familyId,
        name: safeChildName,
        // Do not invent a child's birth date during registration; collect it only if the guardian chooses.
        avatarId: 'fox',
        themeColor: 'amber',
        status: 'active',
        createdAt: now
      });

      // Missões iniciais do dia a dia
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

      // Recompensas combinadas em família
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

      // Estrelas mágicas de boas-vindas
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
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const requestKey = `ip:${clientIp}`;
    const requestCheck = loginRequestLimiter.check(requestKey);
    if (!requestCheck.allowed) {
      res.status(429).json({ error: `Muitas tentativas de login a partir deste endereço. Aguarde ${requestCheck.retryAfterSeconds} segundos.` });
      return;
    }
    // Count every login attempt, including empty/malformed credential payloads.
    loginRequestLimiter.recordFailure(requestKey);

    const { email, password } = req.body as Record<string, string>;
    const cleanEmail = typeof email === 'string' && email.length <= 254
      ? email.trim().toLowerCase()
      : '';

    if (!cleanEmail || !password) {
      res.status(400).json({ error: 'Preencha um e-mail válido e a senha para entrar.' });
      return;
    }

    // Chave composta (IP + E-mail) para evitar que atacantes provoquem negação de serviço em contas legítimas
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
      // Limpeza de sessões expiradas
      const nowIso = new Date().toISOString();
      db.sessions = db.sessions.filter((s) => s.expiresAt > nowIso);

      const family = db.families.find((item) => item.email.toLowerCase() === cleanEmail);
      const familyMember = family
        ? undefined
        : db.familyMembers.find(
            (member) => member.email.toLowerCase() === cleanEmail && member.status === 'active'
          );
      const passwordHash = family?.passwordHash || familyMember?.passwordHash;

      if (!passwordHash || !verifySecret(password, passwordHash)) {
        loginRateLimiter.recordFailure(compositeKey);
        ipRateLimiter.recordFailure(ipKey);
        throw new Error('E-mail ou senha incorretos.');
      }

      const familyId = family?.id || familyMember?.familyId;
      if (!familyId) throw new Error('E-mail ou senha incorretos.');

      // Clear failed-attempt counters for the authenticated login.
      loginRateLimiter.recordSuccess(compositeKey);
      ipRateLimiter.recordSuccess(ipKey);

      // Rehash legacy password hashes for both owner and invited guardian accounts.
      if (family && needsSecretRehash(family.passwordHash)) {
        family.passwordHash = hashSecretSecure(password);
      } else if (familyMember && needsSecretRehash(familyMember.passwordHash)) {
        familyMember.passwordHash = hashSecretSecure(password);
      }

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString();
      db.sessions.push({
        token,
        familyId,
        memberId: familyMember?.id,
        expiresAt
      });

      return { token, familyId };
    });

    const snapshot = buildFamilySnapshot(result.familyId);
    res.json({ token: result.token, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha na autenticação.';
    res.status(401).json({ error: message });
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

async function sendPasswordResetEmail(to: string, token: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const sender = process.env.EMAIL_FROM?.trim();
  const appUrl = process.env.APP_URL?.trim();
  if (!apiKey || !sender || !appUrl) return false;

  let resetUrl: URL;
  try {
    resetUrl = new URL('/', appUrl);
    if (process.env.NODE_ENV === 'production' && resetUrl.protocol !== 'https:') return false;
    // Keep the one-time secret in the URL fragment so it is not sent in HTTP requests or Referer headers.
    resetUrl.hash = new URLSearchParams({ resetToken: token }).toString();
  } catch {
    return false;
  }

  const plainText = [
    'Recebemos uma solicitação para redefinir a senha da sua conta Rotina Mágica.',
    '',
    'Abra o link abaixo em até 15 minutos para escolher uma nova senha:',
    resetUrl.href,
    '',
    'Se você não solicitou esta alteração, ignore esta mensagem.'
  ].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
    <h1 style="color:#b45309">Rotina Mágica</h1>
    <p>Recebemos uma solicitação para redefinir a senha da sua conta.</p>
    <p>Este link expira em 15 minutos e só pode ser usado uma vez.</p>
    <p style="margin:28px 0"><a href="${resetUrl.href}" style="background:#f59e0b;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Criar nova senha</a></p>
    <p>Se o botão não funcionar, copie este endereço para o navegador:</p>
    <p style="word-break:break-all">${resetUrl.href}</p>
    <p>Se você não solicitou esta alteração, ignore esta mensagem.</p>
  </div>`;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `password-reset-${hashResetToken(token)}`
      },
      body: JSON.stringify({
        from: sender,
        to: [to],
        subject: 'Redefina sua senha | Rotina Mágica',
        html,
        text: plainText
      }),
      signal: AbortSignal.timeout(10_000)
    });

    if (!response.ok) {
      console.error(`[PasswordReset] Provedor de e-mail recusou a solicitação (HTTP ${response.status}).`);
      return false;
    }
    return true;
  } catch (error) {
    console.error('[PasswordReset] Não foi possível enviar o e-mail de recuperação:', error instanceof Error ? error.message : 'erro desconhecido');
    return false;
  }
}

// Fluxo seguro de recuperação de senha com tokens de uso único e prazo de expiração (15 min)
app.post('/api/auth/request-password-reset', async (req: Request, res: Response) => {
  try {
    // Sempre retorna a mesma mensagem neutra para evitar enumeração de contas.
    const genericResponse = {
      ok: true,
      message: 'Se este e-mail estiver cadastrado, as instruções seguras de recuperação foram processadas.'
    };
    const requestKey = `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
    const requestCheck = passwordResetRequestLimiter.check(requestKey);
    if (!requestCheck.allowed) {
      res.status(429).json(genericResponse);
      return;
    }
    passwordResetRequestLimiter.recordFailure(requestKey);

    const { email } = req.body as { email?: unknown };
    const cleanEmail = typeof email === 'string' && email.length <= 254
      ? email.trim().toLowerCase()
      : '';
    const allowDevTokens =
      process.env.NODE_ENV !== 'production' &&
      process.env.ENABLE_DEV_RESET_TOKENS !== 'false';

    if (!allowDevTokens && (
      !process.env.RESEND_API_KEY?.trim() ||
      !process.env.EMAIL_FROM?.trim() ||
      !process.env.APP_URL?.trim()
    )) {
      // Do not create an undisclosed, unusable token when the production mail service is missing.
      console.error('[PasswordReset] Recuperação por e-mail indisponível: configure RESEND_API_KEY, EMAIL_FROM e APP_URL.');
      res.json(genericResponse);
      return;
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.json(genericResponse);
      return;
    }

    const resetTokenData = await dbStore.transact((db) => {
      const nowMs = Date.now();
      // Bound persistent growth by removing consumed and expired one-time tokens on each request.
      db.passwordResetTokens = db.passwordResetTokens.filter(
        (item) => !item.used && Date.parse(item.expiresAt) > nowMs
      );
      const family = db.families.find((item) => item.email.toLowerCase() === cleanEmail);
      const familyMember = family
        ? undefined
        : db.familyMembers.find(
            (member) => member.email.toLowerCase() === cleanEmail && member.status === 'active'
          );
      const familyId = family?.id || familyMember?.familyId;
      if (!familyId) return null;

      const { token, tokenHash } = generatePasswordResetToken();
      const expiresAt = new Date(Date.now() + 1000 * 60 * 15).toISOString();
      const familyMemberId = familyMember?.id;

      // Invalidate previous reset tokens only for this specific account.
      db.passwordResetTokens = db.passwordResetTokens.filter(
        (item) => item.familyId !== familyId || item.familyMemberId !== familyMemberId
      );
      db.passwordResetTokens.push({
        tokenHash,
        familyId,
        familyMemberId,
        expiresAt,
        used: false
      });

      return { token, email: cleanEmail };
    });

    // In production, deliver the one-time token by email; never include it in the HTTP response.
    if (resetTokenData && !allowDevTokens) {
      const sent = await sendPasswordResetEmail(resetTokenData.email, resetTokenData.token);
      if (!sent) {
        const tokenHash = hashResetToken(resetTokenData.token);
        await dbStore.transact((db) => {
          db.passwordResetTokens = db.passwordResetTokens.filter((item) => item.tokenHash !== tokenHash);
        });
      }
    }

    res.json({
      ...genericResponse,
      ...(allowDevTokens && resetTokenData
        ? { devResetToken: resetTokenData.token }
        : {})
    });
  } catch {
    res.status(500).json({ error: 'Erro ao processar solicitação de recuperação de senha.' });
  }
});

app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
  try {
    const confirmationKey = `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
    const confirmationCheck = passwordResetConfirmLimiter.check(confirmationKey);
    if (!confirmationCheck.allowed) {
      res.status(429).json({ error: 'Muitas tentativas de redefinição. Aguarde alguns minutos e tente novamente.' });
      return;
    }
    passwordResetConfirmLimiter.recordFailure(confirmationKey);

    const { token, newPassword } = req.body as { token?: string; newPassword?: string };

    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)) {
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

      if (record.familyMemberId) {
        const familyMember = db.familyMembers.find(
          (member) => member.id === record.familyMemberId && member.familyId === record.familyId
        );
        if (!familyMember) throw new Error('Conta do responsável convidado não encontrada.');

        familyMember.passwordHash = hashSecretSecure(newPassword!);
        record.used = true;
        db.sessions = db.sessions.filter((session) => session.memberId !== familyMember.id);
      } else {
        const family = db.families.find((item) => item.id === record.familyId);
        if (!family) throw new Error('Conta familiar associada não encontrada.');

        family.passwordHash = hashSecretSecure(newPassword!);
        record.used = true;
        db.sessions = db.sessions.filter((session) => session.familyId !== family.id);
      }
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
    const result = await dbStore.transact((db) => {
      const family = db.families.find((item) => item.id === familyId);
      if (!family) return { ok: false as const, error: 'Família não encontrada.' };

      // Return the failure as data so lockout counters are committed instead of rolled back.
      const error = verifyFamilyParentPin(family, cleanPin);
      return error ? { ok: false as const, error } : { ok: true as const };
    });

    if (!result.ok) {
      res.status(403).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  } catch {
    res.status(403).json({ error: 'Acesso parental negado.' });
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

app.post('/api/family/invites', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.memberId) {
    res.status(403).json({ error: 'Somente o titular da família pode criar convites de acesso.' });
    return;
  }
  const { parentPin } = req.body as { parentPin?: string };
  if (typeof parentPin !== 'string' || !/^\d{4}$/.test(parentPin.trim())) {
    res.status(400).json({ error: 'Informe o PIN parental de 4 dígitos para criar um convite.' });
    return;
  }

  const configuredAppUrl = process.env.APP_URL?.trim();
  let appUrl: URL;
  try {
    appUrl = new URL(configuredAppUrl || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000'));
    if (!['http:', 'https:'].includes(appUrl.protocol)) throw new Error('Invalid protocol');
    if (process.env.NODE_ENV === 'production' && appUrl.protocol !== 'https:') throw new Error('HTTPS required');
  } catch {
    res.status(500).json({ error: 'APP_URL precisa ser configurada como HTTPS em produção antes de criar convites.' });
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashResetToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  try {
    const result = await dbStore.transact((db) => {
      const family = db.families.find((item) => item.id === req.familyId);
      if (!family) return { ok: false as const, error: 'Família não encontrada.' };
      if (family.planTier !== 'premium') {
        return { ok: false as const, error: 'O compartilhamento de acesso está disponível no Família Premium.' };
      }

      // Commit PIN failure counters so repeated guesses cannot bypass the lockout.
      const pinError = verifyFamilyParentPin(family, parentPin.trim());
      if (pinError) return { ok: false as const, error: pinError };

      const activeMembers = db.familyMembers.filter(
        (member) => member.familyId === family.id && member.status === 'active'
      );
      if (activeMembers.length >= 2) {
        return { ok: false as const, error: 'O plano permite até dois responsáveis convidados além do titular.' };
      }

      db.familyInviteTokens = db.familyInviteTokens.filter(
        (invite) => invite.familyId !== family.id ||
          (!invite.usedAt && new Date(invite.expiresAt).getTime() > now.getTime())
      );
      const pendingInvites = db.familyInviteTokens.filter(
        (invite) => invite.familyId === family.id &&
          !invite.usedAt &&
          new Date(invite.expiresAt).getTime() > now.getTime()
      );
      if (pendingInvites.length >= 2) {
        return { ok: false as const, error: 'Já existem dois convites pendentes. Aguarde um deles expirar antes de criar outro.' };
      }

      db.familyInviteTokens.push({
        tokenHash,
        familyId: family.id,
        createdAt: now.toISOString(),
        expiresAt
      });
      return { ok: true as const };
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }

    const inviteUrl = new URL('/', appUrl);
    inviteUrl.searchParams.set('invite', rawToken);
    res.status(201).json({ inviteUrl: inviteUrl.toString(), expiresAt });
  } catch {
    res.status(500).json({ error: 'Não foi possível criar o convite agora. Tente novamente.' });
  }
});

app.post('/api/family/invites/accept', async (req: Request, res: Response) => {
  const body = req.body as { token?: unknown; guardianName?: unknown; email?: unknown; password?: unknown };
  const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
  const guardianName = sanitizeText(typeof body.guardianName === 'string' ? body.guardianName : '', 100);
  const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!/^[A-Za-z0-9_-]{40,50}$/.test(rawToken)) {
    res.status(400).json({ error: 'O link de convite é inválido ou está incompleto.' });
    return;
  }
  if (guardianName.length < 2) {
    res.status(400).json({ error: 'Informe o nome do responsável convidado.' });
    return;
  }
  if (!cleanEmail.includes('@') || cleanEmail.length < 5 || cleanEmail.length > 254) {
    res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
    return;
  }
  const passwordStrength = validatePasswordStrength(password);
  if (!passwordStrength.valid) {
    res.status(400).json({ error: passwordStrength.reason });
    return;
  }

  try {
    const result = await dbStore.transact((db) => {
      const now = new Date();
      const tokenHash = hashResetToken(rawToken);
      const invite = db.familyInviteTokens.find(
        (item) => item.tokenHash === tokenHash &&
          !item.usedAt &&
          new Date(item.expiresAt).getTime() > now.getTime()
      );
      if (!invite) throw new Error('O convite expirou, já foi utilizado ou não é válido. Peça um novo link à família.');

      const family = db.families.find((item) => item.id === invite.familyId);
      if (!family || family.planTier !== 'premium') {
        throw new Error('Este convite já não está ativo para uma família Premium.');
      }

      if (
        db.families.some((item) => item.email.toLowerCase() === cleanEmail) ||
        db.familyMembers.some((item) => item.email.toLowerCase() === cleanEmail)
      ) {
        throw new Error('Já existe uma conta cadastrada com este e-mail.');
      }

      const activeMembers = db.familyMembers.filter(
        (member) => member.familyId === family.id && member.status === 'active'
      );
      if (activeMembers.length >= 2) {
        throw new Error('O limite de responsáveis convidados foi atingido.');
      }

      const memberId = `member-${crypto.randomUUID().slice(0, 12)}`;
      const member = {
        id: memberId,
        familyId: family.id,
        guardianName,
        email: cleanEmail,
        passwordHash: hashSecretSecure(password),
        status: 'active' as const,
        createdAt: now.toISOString()
      };
      db.familyMembers.push(member);
      invite.usedAt = now.toISOString();

      const sessionToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
      db.sessions.push({
        token: sessionToken,
        familyId: family.id,
        memberId,
        expiresAt
      });

      return { token: sessionToken, familyId: family.id };
    });

    res.status(201).json({ token: result.token, snapshot: buildFamilySnapshot(result.familyId) });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Não foi possível aceitar o convite.' });
  }
});

app.delete('/api/family/members/:memberId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.memberId) {
    res.status(403).json({ error: 'Somente o titular da família pode revogar acessos adicionais.' });
    return;
  }
  const { parentPin } = req.body as { parentPin?: string };
  const memberId = req.params.memberId;
  if (typeof parentPin !== 'string' || !/^\d{4}$/.test(parentPin.trim())) {
    res.status(400).json({ error: 'Informe o PIN parental de 4 dígitos para remover um responsável.' });
    return;
  }

  try {
    const result = await dbStore.transact((db) => {
      const family = db.families.find((item) => item.id === req.familyId);
      if (!family) return { ok: false as const, error: 'Família não encontrada.' };

      const pinError = verifyFamilyParentPin(family, parentPin.trim());
      if (pinError) return { ok: false as const, error: pinError };

      const member = db.familyMembers.find(
        (item) => item.id === memberId && item.familyId === family.id && item.status === 'active'
      );
      if (!member) return { ok: false as const, error: 'Responsável convidado não encontrado.' };
      if (member.id === req.memberId) {
        return { ok: false as const, error: 'Você não pode revogar seu próprio acesso por aqui. Peça ao titular da família para fazer isso.' };
      }

      member.status = 'disabled';
      db.sessions = db.sessions.filter((session) => session.memberId !== member.id);
      db.passwordResetTokens = db.passwordResetTokens.filter(
        (record) => record.familyMemberId !== member.id
      );
      return { ok: true as const, familyId: family.id };
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ snapshot: buildFamilySnapshot(result.familyId) });
  } catch {
    res.status(500).json({ error: 'Não foi possível remover o acesso agora. Tente novamente.' });
  }
});

app.patch('/api/family/settings', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const familyName = typeof body.familyName === 'string' ? body.familyName : '';
  const guardianName = typeof body.guardianName === 'string' ? body.guardianName : '';
  const currentPin = typeof body.currentPin === 'string' ? body.currentPin : '';
  const newPin = typeof body.newPin === 'string' ? body.newPin : '';

  if (req.memberId && newPin) {
    res.status(403).json({ error: 'Somente o titular da família pode alterar o PIN parental.' });
    return;
  }

  const safeFamilyName = sanitizeText(familyName, 100);
  const safeGuardianName = sanitizeText(guardianName, 100);

  try {
    const result = await dbStore.transact((db) => {
      const family = db.families.find((item) => item.id === req.familyId);
      if (!family) return { ok: false as const, error: 'Família não encontrada.' };

      if (newPin) {
        // Return failed verification as data so PIN lockout counters are committed.
        const pinError = verifyFamilyParentPin(family, currentPin.trim());
        if (pinError) return { ok: false as const, error: pinError };
        if (!/^\d{4}$/.test(newPin.trim())) {
          return { ok: false as const, error: 'O novo PIN parental deve conter exatamente 4 dígitos numéricos.' };
        }
        family.parentPinHash = hashSecretSecure(newPin.trim());
      }

      if (safeFamilyName.length >= 2) family.familyName = safeFamilyName;
      if (safeGuardianName.length >= 2) family.guardianName = safeGuardianName;
      return { ok: true as const };
    });

    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ snapshot: buildFamilySnapshot(req.familyId!) });
  } catch {
    res.status(400).json({ error: 'Erro ao atualizar as configurações da família.' });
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
      parentPinAttempts: _pinAttempts,
      parentPinLockedUntil: _pinLockedUntil,
      stripeCustomerId: _stripeCustomerId,
      stripeSubscriptionId: _stripeSubscriptionId,
      stripePastDueSince: _stripePastDueSince,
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
  if (req.memberId) {
    res.status(403).json({ error: 'Somente o titular pode excluir a conta e os dados de toda a família.' });
    return;
  }
  const familyId = req.familyId!;
  try {
    const family = dbStore.read((db) => db.families.find((item) => item.id === familyId));
    if (!family) {
      res.status(404).json({ error: 'Conta familiar não encontrada.' });
      return;
    }

    const subscriptionStatus = family.stripeSubscriptionStatus;
    const hasPotentiallyActiveSubscription = Boolean(
      family.stripeSubscriptionId &&
      !['canceled', 'cancelled', 'inactive', 'incomplete_expired'].includes(subscriptionStatus || '')
    );

    // Do not erase account data while leaving a paid Stripe subscription running.
    if (hasPotentiallyActiveSubscription) {
      const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
      if (!isStripeSecretAllowedForEnvironment(secretKey)) {
        res.status(503).json({ error: 'Não foi possível confirmar o cancelamento da assinatura. Cancele-a pelo portal de cobrança antes de excluir a conta.' });
        return;
      }

      const cancelResponse = await fetch(
        `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(family.stripeSubscriptionId!)}`,
        {
          method: 'DELETE',
          signal: AbortSignal.timeout(12_000),
          headers: { Authorization: `Bearer ${secretKey}` }
        }
      );
      if (!cancelResponse.ok) {
        res.status(502).json({ error: 'A assinatura não pôde ser cancelada. Os dados da conta foram preservados; tente novamente ou use o portal de cobrança.' });
        return;
      }
    }

    await dbStore.transact((db) => {
      db.families = db.families.filter((f) => f.id !== familyId);
      db.children = db.children.filter((c) => c.familyId !== familyId);
      db.missions = db.missions.filter((m) => m.familyId !== familyId);
      db.completions = db.completions.filter((c) => c.familyId !== familyId);
      db.transactions = db.transactions.filter((t) => t.familyId !== familyId);
      db.rewards = db.rewards.filter((r) => r.familyId !== familyId);
      db.redemptions = db.redemptions.filter((r) => r.familyId !== familyId);
      db.familyMembers = db.familyMembers.filter((member) => member.familyId !== familyId);
      db.familyInviteTokens = db.familyInviteTokens.filter((invite) => invite.familyId !== familyId);
      db.sessions = db.sessions.filter((session) => session.familyId !== familyId);
      db.passwordResetTokens = db.passwordResetTokens.filter((token) => token.familyId !== familyId);
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Não foi possível excluir a conta com segurança. Nenhum sucesso foi confirmado.' });
  }
});

// ============================================================================
// 4.2. PERFIS INFANTIS (VALIDAÇÃO DE LIMITES NO BACKEND E ISOLAMENTO)
// ============================================================================

app.post('/api/children', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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

    if (age !== undefined && (!Number.isInteger(Number(age)) || Number(age) < 1 || Number(age) > 18)) {
      res.status(400).json({ error: 'A idade deve ser um número inteiro entre 1 e 18 anos.' });
      return;
    }
    if (birthDate !== undefined && birthDate !== '' && !isValidBirthDate(birthDate)) {
      res.status(400).json({ error: 'Informe uma data de nascimento válida, sem datas futuras.' });
      return;
    }
    if (avatarId !== undefined && !['fox', 'bear', 'lion', 'rabbit', 'panda', 'cat', 'dog', 'star', 'rocket', 'unicorn'].includes(avatarId)) {
      res.status(400).json({ error: 'Avatar infantil inválido.' });
      return;
    }
    if (themeColor !== undefined && !['amber', 'emerald', 'sky', 'rose', 'violet', 'indigo', 'orange'].includes(themeColor)) {
      res.status(400).json({ error: 'Tema visual inválido.' });
      return;
    }
    const parsedAge = age !== undefined ? Number(age) : undefined;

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
        birthDate: birthDate ? birthDate.trim() : undefined,
        avatarId: avatarId || 'fox',
        photoUrl: photoUrl || undefined,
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
    const { name, birthDate, age, avatarId, themeColor, status, photoUrl } = req.body as Partial<ChildProfile>;

    if (age !== undefined && (!Number.isInteger(Number(age)) || Number(age) < 1 || Number(age) > 18)) {
      res.status(400).json({ error: 'A idade deve ser um número inteiro entre 1 e 18 anos.' });
      return;
    }
    if (birthDate !== undefined && birthDate !== '' && !isValidBirthDate(birthDate)) {
      res.status(400).json({ error: 'Informe uma data de nascimento válida, sem datas futuras.' });
      return;
    }
    if (avatarId !== undefined && !['fox', 'bear', 'lion', 'rabbit', 'panda', 'cat', 'dog', 'star', 'rocket', 'unicorn'].includes(avatarId)) {
      res.status(400).json({ error: 'Avatar infantil inválido.' });
      return;
    }
    if (themeColor !== undefined && !['amber', 'emerald', 'sky', 'rose', 'violet', 'indigo', 'orange'].includes(themeColor)) {
      res.status(400).json({ error: 'Tema visual inválido.' });
      return;
    }

    if (photoUrl !== undefined && photoUrl !== '') {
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
        const numAge = Number(age);
        child.age = !isNaN(numAge) && numAge >= 1 && numAge <= 18 ? numAge : undefined;
      }
      if (birthDate !== undefined) {
        child.birthDate = birthDate ? birthDate.trim() : undefined;
      }
      if (avatarId) child.avatarId = avatarId;
      if (themeColor) child.themeColor = themeColor;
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
      timeZone,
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
      timeZone?: string;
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

    if (!isValidDaysOfWeek(daysOfWeek)) {
      res.status(400).json({ error: 'Selecione entre 1 e 7 dias únicos e válidos para a missão.' });
      return;
    }

    const normalizedScheduledTime = typeof scheduledTime === 'string' && scheduledTime.trim()
      ? scheduledTime.trim()
      : undefined;
    if (normalizedScheduledTime && !/^(?:([01]\d|2[0-3])):([0-5]\d)$/.test(normalizedScheduledTime)) {
      res.status(400).json({ error: 'Informe um horário válido no formato HH:MM.' });
      return;
    }

    const requestedTimeZone = typeof timeZone === 'string' && timeZone.trim()
      ? timeZone.trim()
      : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: requestedTimeZone });
    } catch {
      res.status(400).json({ error: 'Fuso horário inválido. Selecione novamente o horário da missão.' });
      return;
    }

    if (frequency !== undefined && !['daily', 'weekly', 'custom'].includes(frequency)) {
      res.status(400).json({ error: 'Frequência da missão inválida.' });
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
        const ownsChild = db.children.some((c) => c.id === childId && c.familyId === familyId && c.status === 'active');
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
        icon: icon || 'sparkles',
        starsReward: Math.round(stars),
        daysOfWeek,
        scheduledTime: normalizedScheduledTime,
        timeZone: requestedTimeZone,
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

app.post('/api/missions/from-templates', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const familyId = req.familyId!;
    const body = req.body as {
      templateIds?: unknown;
      childId?: unknown;
      timeZone?: unknown;
      customizations?: unknown;
    };
    const templateIds = body.templateIds;
    const childId = typeof body.childId === 'string' ? body.childId : 'all';
    const timeZone = typeof body.timeZone === 'string' && body.timeZone.trim()
      ? body.timeZone.trim()
      : 'America/Sao_Paulo';

    if (
      !Array.isArray(templateIds) ||
      templateIds.length < 1 ||
      templateIds.length > 20 ||
      !templateIds.every((id): id is string => typeof id === 'string')
    ) {
      res.status(400).json({ error: 'Selecione entre 1 e 20 modelos de missão válidos.' });
      return;
    }

    const uniqueTemplateIds = [...new Set(templateIds)];
    if (uniqueTemplateIds.length !== templateIds.length) {
      res.status(400).json({ error: 'O pacote contém modelos duplicados.' });
      return;
    }

    const templates = uniqueTemplateIds.map((id) => MISSION_TEMPLATES.find((item) => item.id === id));
    if (templates.some((item) => !item)) {
      res.status(400).json({ error: 'Um ou mais modelos de missão não são válidos.' });
      return;
    }

    const customizations: Record<string, {
      scheduledTime?: string | null;
      starsReward?: number;
      daysOfWeek?: DayOfWeek[];
      requiresApproval?: boolean;
    }> = {};

    if (body.customizations !== undefined) {
      if (!body.customizations || typeof body.customizations !== 'object' || Array.isArray(body.customizations)) {
        res.status(400).json({ error: 'As personalizações da rotina possuem formato inválido.' });
        return;
      }

      const allowedTemplateIds = new Set(uniqueTemplateIds);
      for (const [templateId, rawOverride] of Object.entries(body.customizations as Record<string, unknown>)) {
        if (!allowedTemplateIds.has(templateId) || !rawOverride || typeof rawOverride !== 'object' || Array.isArray(rawOverride)) {
          res.status(400).json({ error: 'A rotina contém uma personalização desconhecida ou inválida.' });
          return;
        }

        const override = rawOverride as Record<string, unknown>;
        const normalized: typeof customizations[string] = {};

        if (override.scheduledTime !== undefined) {
          if (override.scheduledTime === null || override.scheduledTime === '') {
            normalized.scheduledTime = null;
          } else if (
            typeof override.scheduledTime === 'string' &&
            /^(?:([01]\\d|2[0-3])):([0-5]\\d)$/.test(override.scheduledTime)
          ) {
            normalized.scheduledTime = override.scheduledTime;
          } else {
            res.status(400).json({ error: 'Um dos horários da rotina é inválido. Use o formato HH:MM.' });
            return;
          }
        }

        if (override.starsReward !== undefined) {
          if (!Number.isInteger(override.starsReward) || (override.starsReward as number) < 1 || (override.starsReward as number) > 100) {
            res.status(400).json({ error: 'Cada missão deve conceder entre 1 e 100 estrelas.' });
            return;
          }
          normalized.starsReward = override.starsReward as number;
        }

        if (override.daysOfWeek !== undefined) {
          if (
            !Array.isArray(override.daysOfWeek) ||
            override.daysOfWeek.length < 1 ||
            override.daysOfWeek.length > 7 ||
            !override.daysOfWeek.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) ||
            new Set(override.daysOfWeek).size !== override.daysOfWeek.length
          ) {
            res.status(400).json({ error: 'Selecione entre 1 e 7 dias válidos para cada missão.' });
            return;
          }
          normalized.daysOfWeek = override.daysOfWeek as DayOfWeek[];
        }

        if (override.requiresApproval !== undefined) {
          if (typeof override.requiresApproval !== 'boolean') {
            res.status(400).json({ error: 'A aprovação parental deve ser ativada ou desativada.' });
            return;
          }
          normalized.requiresApproval = override.requiresApproval;
        }

        customizations[templateId] = normalized;
      }
    }

    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
    } catch {
      res.status(400).json({ error: 'Fuso horário inválido.' });
      return;
    }

    let installationResult: {
      createdCount: number;
      skippedCount: number;
      createdTitles: string[];
    } = { createdCount: 0, skippedCount: 0, createdTitles: [] };

    await dbStore.transact((db) => {
      const family = db.families.find((item) => item.id === familyId);
      if (!family) throw new Error('Família não encontrada.');
      if (family.planTier !== 'premium') {
        throw new Error('A instalação de rotinas completas está disponível no Família Premium.');
      }

      if (childId !== 'all') {
        const ownsChild = db.children.some(
          (child) => child.id === childId && child.familyId === familyId && child.status === 'active'
        );
        if (!ownsChild) throw new Error('Perfil infantil inválido para esta família.');
      }

      const createdMissions: Mission[] = [];
      let skippedCount = 0;

      for (const template of templates as NonNullable<(typeof templates)[number]>[]) {
        const normalizedTitle = template.title.trim().toLocaleLowerCase('pt-BR');
        const alreadyExists = db.missions.some((mission) =>
          mission.familyId === familyId &&
          mission.status === 'active' &&
          mission.title.trim().toLocaleLowerCase('pt-BR') === normalizedTitle &&
          (mission.childId === childId || mission.childId === 'all')
        );

        if (alreadyExists) {
          skippedCount += 1;
          continue;
        }

        const override = customizations[template.id] || {};
        const starsReward = override.starsReward ?? template.starsReward;
        const daysOfWeek = override.daysOfWeek ?? [...template.daysOfWeek];
        const scheduledTime = override.scheduledTime !== undefined
          ? override.scheduledTime || undefined
          : template.scheduledTime;

        createdMissions.push({
          id: `mis-${crypto.randomUUID().slice(0, 8)}`,
          familyId,
          childId,
          title: template.title,
          description: template.description,
          category: template.category,
          icon: template.icon,
          starsReward,
          daysOfWeek,
          scheduledTime,
          timeZone,
          frequency: daysOfWeek.length === 7 ? 'daily' : 'weekly',
          requiresApproval: override.requiresApproval ?? template.requiresApproval,
          status: 'active',
          createdAt: new Date().toISOString()
        });
      }

      const activeMissionCount = db.missions.filter(
        (mission) => mission.familyId === familyId && mission.status === 'active'
      ).length;
      if (activeMissionCount + createdMissions.length > PLAN_CONFIGS.premium.maxActiveMissions) {
        throw new Error(
          `Essa rotina precisa de ${createdMissions.length} vagas, mas o plano permite no máximo ${PLAN_CONFIGS.premium.maxActiveMissions} missões ativas.`
        );
      }

      db.missions.push(...createdMissions);
      installationResult = {
        createdCount: createdMissions.length,
        skippedCount,
        createdTitles: createdMissions.map((mission) => mission.title)
      };
    });

    res.status(200).json({
      snapshot: buildFamilySnapshot(familyId),
      createdCount: installationResult.createdCount,
      skippedCount: installationResult.skippedCount,
      createdTitles: installationResult.createdTitles
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Não foi possível instalar a rotina.' });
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
      if (updates.category && MISSION_CATEGORIES.includes(updates.category)) {
        mission.category = updates.category;
      }
      if (typeof updates.icon === 'string') {
        mission.icon = updates.icon;
      }
      if (updates.starsReward !== undefined) {
        const stars = Number(updates.starsReward);
        if (!Number.isFinite(stars) || stars < 1 || stars > 100) {
          throw new Error('A recompensa deve estar entre 1 e 100 estrelas.');
        }
        mission.starsReward = Math.round(stars);
      }
      if (updates.daysOfWeek !== undefined) {
        if (!isValidDaysOfWeek(updates.daysOfWeek)) {
          throw new Error('Selecione entre 1 e 7 dias únicos e válidos para a missão.');
        }
        mission.daysOfWeek = [...updates.daysOfWeek];
      }
      if (updates.scheduledTime !== undefined) {
        const scheduled = typeof updates.scheduledTime === 'string' ? updates.scheduledTime.trim() : '';
        if (scheduled && !/^(?:([01]\d|2[0-3])):([0-5]\d)$/.test(scheduled)) {
          throw new Error('Informe um horário válido no formato HH:MM.');
        }
        mission.scheduledTime = scheduled || undefined;
      }
      if (updates.timeZone !== undefined) {
        const requestedTimeZone = typeof updates.timeZone === 'string' ? updates.timeZone.trim() : '';
        if (requestedTimeZone) {
          try {
            new Intl.DateTimeFormat('en-US', { timeZone: requestedTimeZone });
          } catch {
            throw new Error('Fuso horário inválido.');
          }
        }
        mission.timeZone = requestedTimeZone || undefined;
      }
      if (updates.frequency !== undefined) {
        if (!['daily', 'weekly', 'custom'].includes(updates.frequency)) {
          throw new Error('Frequência da missão inválida.');
        }
        mission.frequency = updates.frequency;
      }
      if (typeof updates.requiresApproval === 'boolean') {
        mission.requiresApproval = updates.requiresApproval;
      }
      if (updates.childId !== undefined) {
        if (typeof updates.childId !== 'string') {
          throw new Error('Perfil infantil inválido para esta missão.');
        }
        if (updates.childId !== 'all') {
          const ownsActiveChild = db.children.some(
            (child) => child.id === updates.childId && child.familyId === familyId && child.status === 'active'
          );
          if (!ownsActiveChild) throw new Error('Perfil infantil inválido para esta família.');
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
    const requestedDateKey = dateKey;

    if (!childId) {
      res.status(400).json({ error: 'Selecione qual criança está concluindo a missão.' });
      return;
    }

    await dbStore.transact((db) => {
      const mission = db.missions.find((m) => m.id === missionId && m.familyId === familyId);
      if (!mission) {
        throw new Error('Missão não encontrada.');
      }
      if (mission.status !== 'active') {
        throw new Error('Esta missão está pausada no momento.');
      }

      const currentTime = new Date();
      if (mission.timeZone) {
        if (!isMissionScheduledForToday(mission, currentTime)) {
          throw new Error('Esta missão não está programada para hoje.');
        }
        const missionDateKey = getMissionDateKey(mission, currentTime);
        if (requestedDateKey && requestedDateKey !== missionDateKey) {
          throw new Error('A missão só pode ser concluída na data local programada.');
        }
      }
      if (!isMissionUnlockedAt(mission, currentTime)) {
        throw new Error(`Esta missão estará disponível às ${mission.scheduledTime}.`);
      }
      const targetDate = mission.timeZone
        ? getMissionDateKey(mission, currentTime)
        : requestedDateKey || getTodayDateKey();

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

      const now = currentTime.toISOString();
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
        reviewedAt: initialStatus === 'approved' ? now : undefined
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
    if (!Number.isFinite(cost) || cost < 1 || cost > 1000) {
      res.status(400).json({ error: 'O custo da recompensa deve ser entre 1 e 1000 estrelas.' });
      return;
    }

    if (redemptionLimit !== undefined && redemptionLimit !== null && redemptionLimit !== 0) {
      if (!Number.isInteger(redemptionLimit) || redemptionLimit < 1 || redemptionLimit > 1000) {
        res.status(400).json({ error: 'O limite de resgates deve ser um número inteiro entre 1 e 1000.' });
        return;
      }
    }

    await dbStore.transact((db) => {
      const normalizedAuthorizedChildId = authorizedChildId || 'all';
      if (normalizedAuthorizedChildId !== 'all') {
        const ownsActiveChild = db.children.some(
          (child) => child.id === normalizedAuthorizedChildId && child.familyId === familyId && child.status === 'active'
        );
        if (!ownsActiveChild) throw new Error('Perfil infantil inválido para esta família.');
      }
      const reward: Reward = {
        id: `rew-${crypto.randomUUID().slice(0, 8)}`,
        familyId,
        authorizedChildId: normalizedAuthorizedChildId,
        title: safeTitle,
        description: safeDescription,
        icon: icon || 'gift',
        costStars: Math.round(cost),
        available: true,
        redemptionLimit: redemptionLimit || undefined,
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
        if (!Number.isFinite(cost) || cost < 1 || cost > 1000) {
          throw new Error('O custo em estrelas deve ser maior que zero.');
        }
        reward.costStars = Math.round(cost);
      }
      if (typeof updates.available === 'boolean') {
        reward.available = updates.available;
      }
      if (updates.authorizedChildId !== undefined) {
        if (typeof updates.authorizedChildId !== 'string') {
          throw new Error('Perfil infantil inválido para esta recompensa.');
        }
        if (updates.authorizedChildId !== 'all') {
          const ownsActiveChild = db.children.some(
            (child) => child.id === updates.authorizedChildId && child.familyId === familyId && child.status === 'active'
          );
          if (!ownsActiveChild) throw new Error('Perfil infantil inválido para esta família.');
        }
        reward.authorizedChildId = updates.authorizedChildId;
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
        updatedAt: now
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
// 5. PLANOS E MONETIZAÇÃO STRIPE & GEO-CURRENCY
// ============================================================================

app.get('/api/geo-currency', (req: Request, res: Response) => {
  const country = getRequestCountry(req);
  res.json({
    currency: getRequestCurrency(req),
    country: country || null,
    source: country ? 'edge-ip-country' : 'default'
  });
});

app.post('/api/billing/checkout-session', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.memberId) {
    res.status(403).json({ error: 'Somente o titular da família pode iniciar ou alterar a assinatura.' });
    return;
  }
  try {
    const { cycle } = req.body as { cycle?: 'monthly' | 'yearly' };
    const billingCycle: 'monthly' | 'yearly' = cycle === 'yearly' ? 'yearly' : 'monthly';
    const currency = getRequestCurrency(req);
    const priceId = getStripePriceId(billingCycle, currency);
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    const missingEnvVars: string[] = [];

    if (!isStripeSecretAllowedForEnvironment(secretKey)) {
      missingEnvVars.push('STRIPE_SECRET_KEY');
    }
    if (!webhookSecret) missingEnvVars.push('STRIPE_WEBHOOK_SECRET');
    if (!priceId) {
      missingEnvVars.push(`STRIPE_PRICE_${billingCycle.toUpperCase()}_ID_${currency}`);
    }

    const configuredAppUrl = process.env.APP_URL?.trim();
    const appUrlValue = configuredAppUrl || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
    let appUrl: URL | undefined;
    if (appUrlValue) {
      try {
        appUrl = new URL(appUrlValue);
        if (!['http:', 'https:'].includes(appUrl.protocol)) throw new Error('Invalid protocol');
        if (process.env.NODE_ENV === 'production' && appUrl.protocol !== 'https:') {
          throw new Error('APP_URL must use HTTPS in production');
        }
      } catch {
        res.status(500).json({ configured: false, error: 'APP_URL precisa ser uma URL HTTP ou HTTPS válida.' });
        return;
      }
    } else {
      missingEnvVars.push('APP_URL');
    }

    if (missingEnvVars.length > 0 || !priceId || !secretKey || !appUrl) {
      res.status(200).json({
        configured: false,
        error: 'O checkout ainda não está completamente configurado. Nenhuma cobrança foi iniciada.',
        missingEnvVars,
        selectedPlan: {
          cycle: billingCycle,
          currency,
          priceIdConfigured: Boolean(priceId),
          priceBrl: billingCycle === 'yearly'
            ? PLAN_CONFIGS.premium.yearlyPriceBrl
            : PLAN_CONFIGS.premium.monthlyPriceBrl
        }
      });
      return;
    }

    const family = dbStore.read((db) => db.families.find((item) => item.id === req.familyId));
    if (!family) {
      res.status(404).json({ configured: true, error: 'Conta familiar não encontrada.' });
      return;
    }

    if (family.planTier === 'premium' && family.stripeSubscriptionStatus === 'active') {
      res.status(409).json({ configured: true, error: 'Esta família já possui uma assinatura Premium ativa.' });
      return;
    }

    const params = new URLSearchParams({
      mode: 'subscription',
      'success_url': `${appUrl.origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      'cancel_url': new URL('/?checkout=cancelled', appUrl).toString(),
      'client_reference_id': family.id,
      customer_email: family.email,
      'line_items[0][price]': priceId,
      'line_items[0][quantity]': '1',
      'metadata[familyId]': family.id,
      'metadata[billingCycle]': billingCycle,
      'metadata[currency]': currency,
      'subscription_data[metadata][familyId]': family.id,
      'subscription_data[metadata][billingCycle]': billingCycle,
      'subscription_data[metadata][currency]': currency
    });

    const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      signal: AbortSignal.timeout(12_000),
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `rotina-magic-${family.id}-${billingCycle}-${Math.floor(Date.now() / 60_000)}`
      },
      body: params.toString()
    });

    const stripePayload = await stripeResponse.json().catch(() => null) as {
      id?: string;
      url?: string;
      error?: { message?: string; type?: string };
    } | null;

    if (!stripeResponse.ok || !stripePayload?.url) {
      res.status(502).json({
        configured: true,
        error: 'O Stripe não conseguiu criar o checkout. Confira os Price IDs, a moeda configurada e o ambiente das chaves.'
      });
      return;
    }

    res.json({
      configured: true,
      checkoutUrl: stripePayload.url,
      sessionId: stripePayload.id,
      cycle: billingCycle,
      currency
    });
  } catch {
    res.status(500).json({ configured: false, error: 'Não foi possível iniciar o checkout agora. Tente novamente em instantes.' });
  }
});

app.post('/api/billing/portal-session', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.memberId) {
    res.status(403).json({ error: 'Somente o titular da família pode gerenciar a assinatura.' });
    return;
  }
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!isStripeSecretAllowedForEnvironment(secretKey)) {
    res.status(503).json({ configured: false, error: 'O gerenciamento da assinatura não está configurado para este ambiente.' });
    return;
  }

  const family = dbStore.read((db) => db.families.find((item) => item.id === req.familyId));
  if (!family) {
    res.status(404).json({ configured: true, error: 'Conta familiar não encontrada.' });
    return;
  }
  if (!family.stripeCustomerId) {
    res.status(409).json({ configured: true, error: 'Não encontramos uma assinatura vinculada a esta conta. Entre em contato com o suporte.' });
    return;
  }

  const configuredAppUrl = process.env.APP_URL?.trim();
  let appUrl: URL;
  try {
    appUrl = new URL(configuredAppUrl || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000'));
    if (!['http:', 'https:'].includes(appUrl.protocol)) throw new Error('Invalid protocol');
    if (process.env.NODE_ENV === 'production' && appUrl.protocol !== 'https:') throw new Error('HTTPS required');
  } catch {
    res.status(500).json({ configured: false, error: 'APP_URL precisa ser uma URL HTTPS válida em produção.' });
    return;
  }

  try {
    const params = new URLSearchParams({
      customer: family.stripeCustomerId,
      return_url: new URL('/?billing=portal-return', appUrl).toString()
    });
    const stripeResponse = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
      method: 'POST',
      signal: AbortSignal.timeout(12_000),
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });
    const stripePayload = await stripeResponse.json().catch(() => null) as {
      url?: string;
      error?: { message?: string };
    } | null;

    if (!stripeResponse.ok || !stripePayload?.url) {
      res.status(502).json({ configured: true, error: 'Não foi possível abrir o portal de assinatura do Stripe.' });
      return;
    }
    res.json({ configured: true, portalUrl: stripePayload.url });
  } catch {
    res.status(502).json({ configured: false, error: 'O portal de assinatura está temporariamente indisponível.' });
  }
});

// Confirma o retorno do Checkout consultando diretamente o Stripe; nunca confia apenas na query string.
app.post('/api/billing/checkout-session/confirm', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (req.memberId) {
    res.status(403).json({ confirmed: false, error: 'Somente o titular da família pode confirmar a assinatura.' });
    return;
  }
  const { sessionId } = req.body as { sessionId?: string };
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();

  if (typeof sessionId !== 'string' || !/^cs_(?:test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    res.status(400).json({ confirmed: false, error: 'Identificador de checkout inválido.' });
    return;
  }
  if (!isStripeSecretAllowedForEnvironment(secretKey)) {
    res.status(503).json({ confirmed: false, error: 'A confirmação de pagamento não está configurada para este ambiente.' });
    return;
  }

  try {
    const stripeUrl = new URL(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
    stripeUrl.searchParams.append('expand[]', 'subscription');

    const stripeResponse = await fetch(stripeUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(12_000),
      headers: { Authorization: `Bearer ${secretKey}` }
    });
    const checkoutSession = await stripeResponse.json().catch(() => null) as {
      id?: string;
      mode?: string;
      status?: string;
      payment_status?: string;
      client_reference_id?: string;
      metadata?: Record<string, unknown>;
      subscription?: string | { status?: string } | null;
    } | null;

    if (!stripeResponse.ok || !checkoutSession?.id || checkoutSession.id !== sessionId) {
      res.status(502).json({ confirmed: false, error: 'Não foi possível verificar o checkout no Stripe.' });
      return;
    }

    const sessionFamilyId =
      typeof checkoutSession.metadata?.familyId === 'string'
        ? checkoutSession.metadata.familyId
        : checkoutSession.client_reference_id;

    if (!sessionFamilyId || sessionFamilyId !== req.familyId) {
      res.status(403).json({ confirmed: false, error: 'Este checkout não pertence à conta familiar autenticada.' });
      return;
    }

    const subscriptionStatus =
      checkoutSession.subscription && typeof checkoutSession.subscription === 'object'
        ? checkoutSession.subscription.status
        : undefined;
    const confirmed =
      checkoutSession.mode === 'subscription' &&
      checkoutSession.status === 'complete' &&
      (checkoutSession.payment_status === 'paid' || checkoutSession.payment_status === 'no_payment_required') &&
      (subscriptionStatus === 'active' || subscriptionStatus === 'trialing');

    if (confirmed) {
      await dbStore.transact((db) => {
        const family = db.families.find((item) => item.id === req.familyId);
        if (!family) throw new Error('Conta familiar não encontrada.');
        family.planTier = 'premium';
        family.stripeSubscriptionStatus = 'active';
      });
    }

    res.json({
      confirmed,
      snapshot: buildFamilySnapshot(req.familyId!)
    });
  } catch {
    res.status(502).json({ confirmed: false, error: 'A confirmação ainda não pôde ser concluída. Aguarde a notificação do Stripe.' });
  }
});

// Webhook Stripe: valida a assinatura HMAC do corpo bruto antes de atualizar qualquer plano.
app.post('/api/billing/webhook', async (req: AuthenticatedRequest, res: Response) => {
  const signatureHeader = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const rawBody = req.rawBody;

  if (!webhookSecret || typeof signatureHeader !== 'string' || !rawBody) {
    res.status(400).json({ error: 'Webhook Stripe inválido ou não configurado.' });
    return;
  }

  const signatureParts = signatureHeader.split(',').map((part) => part.trim().split('=', 2));
  const timestampText = signatureParts.find(([key]) => key === 't')?.[1];
  const signatures = signatureParts.filter(([key]) => key === 'v1').map(([, value]) => value);
  const timestamp = Number(timestampText);

  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300 || signatures.length === 0) {
    res.status(400).json({ error: 'Assinatura Stripe inválida ou expirada.' });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.`)
    .update(rawBody)
    .digest();

  const signatureIsValid = signatures.some((candidate) => {
    if (!/^[a-f0-9]{64}$/i.test(candidate)) return false;
    const provided = Buffer.from(candidate, 'hex');
    return provided.length === expectedSignature.length && crypto.timingSafeEqual(provided, expectedSignature);
  });

  if (!signatureIsValid) {
    res.status(400).json({ error: 'Assinatura Stripe inválida.' });
    return;
  }

  const event = req.body as {
    id?: string;
    type?: string;
    data?: { object?: Record<string, unknown> };
  };
  if (!event.id || !event.type) {
    res.status(400).json({ error: 'Evento Stripe sem identificador ou tipo válido.' });
    return;
  }

  const eventId = event.id;
  const eventType = event.type;
  const object = event.data?.object || {};
  const metadata = object.metadata && typeof object.metadata === 'object'
    ? object.metadata as Record<string, unknown>
    : {};
  const metadataFamilyId = typeof metadata.familyId === 'string' ? metadata.familyId : undefined;
  const clientReferenceId = typeof object.client_reference_id === 'string'
    ? object.client_reference_id
    : undefined;
  const familyId = metadataFamilyId || clientReferenceId;

  try {
    let duplicate = false;
    await dbStore.transact((db) => {
      if (db.processedStripeEventIds.includes(eventId)) {
        duplicate = true;
        return;
      }

      if (eventType === 'checkout.session.completed' && familyId) {
        const mode = object.mode;
        const paymentStatus = object.payment_status;
        if (
          mode === 'subscription' &&
          (paymentStatus === 'paid' || paymentStatus === 'no_payment_required')
        ) {
          const family = db.families.find((item) => item.id === familyId);
          if (family) {
            family.planTier = 'premium';
            family.stripeSubscriptionStatus = 'active';
            if (typeof object.customer === 'string') family.stripeCustomerId = object.customer;
            if (typeof object.subscription === 'string') family.stripeSubscriptionId = object.subscription;
            family.stripePastDueSince = undefined;
          }
        }
      }

      if (
        (eventType === 'customer.subscription.created' || eventType === 'customer.subscription.updated') &&
        metadataFamilyId
      ) {
        const status = typeof object.status === 'string' ? object.status : 'inactive';
        const family = db.families.find((item) => item.id === metadataFamilyId);
        if (family) {
          if (typeof object.customer === 'string') family.stripeCustomerId = object.customer;
          if (typeof object.id === 'string') family.stripeSubscriptionId = object.id;
          if (status === 'active' || status === 'trialing') {
            family.planTier = 'premium';
            family.stripeSubscriptionStatus = 'active';
            family.stripePastDueSince = undefined;
          } else if (status === 'past_due') {
            const entitlement = reconcilePastDueEntitlement({
              planTier: family.planTier,
              stripePastDueSince: family.stripePastDueSince
            });
            family.planTier = entitlement.planTier;
            family.stripePastDueSince = entitlement.stripePastDueSince;
            family.stripeSubscriptionStatus = 'past_due';
          } else {
            family.planTier = 'free';
            family.stripeSubscriptionStatus = 'inactive';
            family.stripePastDueSince = undefined;
          }
        }
      }

      if (eventType === 'customer.subscription.deleted' && metadataFamilyId) {
        const family = db.families.find((item) => item.id === metadataFamilyId);
        if (family) {
          family.planTier = 'free';
          family.stripeSubscriptionStatus = 'inactive';
          family.stripePastDueSince = undefined;
          family.stripeSubscriptionId = undefined;
        }
      }

      db.processedStripeEventIds.push(eventId);
      // Keep a bounded event ledger; Stripe retries are idempotent across normal retry windows.
      if (db.processedStripeEventIds.length > 10_000) {
        db.processedStripeEventIds.splice(0, db.processedStripeEventIds.length - 10_000);
      }
    });

    res.json({ received: true, eventId, duplicate });

  } catch {
    res.status(500).json({ error: 'Não foi possível processar o evento de cobrança.' });
  }
});

// ============================================================================
// INICIALIZAÇÃO DO SERVIDOR EXPRESS + VITE
// ============================================================================

async function startServer() {
  if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL é obrigatória em produção. Configure PostgreSQL antes de iniciar o serviço.');
  }

  await dbStore.initialize();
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

startServer().catch((error: unknown) => {
  console.error('[Server] Não foi possível iniciar a Rotina Mágica:', error instanceof Error ? error.message : 'erro desconhecido');
  process.exitCode = 1;
});
