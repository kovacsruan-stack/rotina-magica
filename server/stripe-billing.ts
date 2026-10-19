import crypto from 'node:crypto';
import type { SupportedCurrency } from '../src/domain/types.ts';

// Configuração canônica de preços em modo de produção
// Produto existente no Stripe: prod_VS5FtibqdnWQzB
// Conta: acct_1UR8d5JKSqr8gbEa
export interface StripePriceConfig {
  priceId: string;
  currency: SupportedCurrency;
  cycle: 'monthly' | 'yearly';
  amountCents: number;
}

export function getPriceEnvKey(currency: SupportedCurrency, cycle: 'monthly' | 'yearly'): string {
  return `STRIPE_PRICE_${currency}_${cycle.toUpperCase()}_ID`;
}

export function getResolvedPriceId(currency: SupportedCurrency, cycle: 'monthly' | 'yearly'): string | null {
  const envKey = getPriceEnvKey(currency, cycle);
  const val = process.env[envKey];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

export function isStripeConfigured(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  const webhook = process.env.STRIPE_WEBHOOK_SECRET;
  return Boolean(
    key &&
    key.startsWith('sk_') &&
    webhook &&
    webhook.startsWith('whsec_')
  );
}

export interface CreateCheckoutSessionOptions {
  familyId: string;
  familyEmail: string;
  priceId: string;
  appBaseUrl: string;
  billingCycle: 'monthly' | 'yearly';
}

/**
 * Criação real de Sessão de Checkout do Stripe usando a API REST oficial v1/checkout/sessions
 * com fetch nativo e chave secreta do servidor, associando metadata à família.
 */
export async function createStripeCheckoutSession(
  options: CreateCheckoutSessionOptions
): Promise<{ url: string | null; sessionId?: string; error?: string }> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith('sk_')) {
    return { url: null, error: 'STRIPE_SECRET_KEY ausente ou inválida no servidor.' };
  }

  const successUrl = `${options.appBaseUrl.replace(/\/$/, '')}/?payment=success&session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${options.appBaseUrl.replace(/\/$/, '')}/?payment=cancelled`;

  const params = new URLSearchParams();
  params.append('mode', 'subscription');
  params.append('payment_method_types[0]', 'card');
  params.append('line_items[0][price]', options.priceId);
  params.append('line_items[0][quantity]', '1');
  params.append('client_reference_id', options.familyId);
  params.append('customer_email', options.familyEmail);
  params.append('metadata[familyId]', options.familyId);
  params.append('metadata[billingCycle]', options.billingCycle);
  params.append('subscription_data[metadata][familyId]', options.familyId);
  params.append('success_url', successUrl);
  params.append('cancel_url', cancelUrl);

  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        url: null,
        error: data.error?.message || `Falha na API do Stripe (HTTP ${res.status})`
      };
    }

    return {
      url: data.url,
      sessionId: data.id
    };
  } catch (err: any) {
    return {
      url: null,
      error: err?.message || 'Erro de conexão de rede com a API do Stripe.'
    };
  }
}

export function verifyStripeSignature(options: {
  rawBody: Buffer;
  signatureHeader: string | undefined;
  webhookSecret: string | undefined;
  toleranceSeconds?: number;
}): { valid: boolean; reason?: string } {
  const { rawBody, signatureHeader, webhookSecret, toleranceSeconds = 300 } = options;

  if (!webhookSecret || !webhookSecret.startsWith('whsec_')) {
    return { valid: false, reason: 'STRIPE_WEBHOOK_SECRET ausente ou inválido.' };
  }
  if (!signatureHeader || typeof signatureHeader !== 'string') {
    return { valid: false, reason: 'Cabeçalho stripe-signature ausente.' };
  }
  if (!rawBody || rawBody.length === 0) {
    return { valid: false, reason: 'Payload bruto ausente.' };
  }

  const parts = signatureHeader.split(',').map((p) => p.trim().split('='));
  const timestampText = parts.find(([k]) => k === 't')?.[1];
  const signatures = parts
    .filter(([k, v]) => k === 'v1' && typeof v === 'string')
    .map(([, v]) => v);

  const timestamp = Number(timestampText);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    return { valid: false, reason: 'Timestamp de assinatura inválido.' };
  }

  const currentSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(currentSeconds - timestamp) > toleranceSeconds) {
    return { valid: false, reason: 'Timestamp de assinatura expirado (tolerância máxima 300s).' };
  }

  if (signatures.length === 0) {
    return { valid: false, reason: 'Esquema de assinatura v1 não encontrado.' };
  }

  const signedPayload = Buffer.concat([
    Buffer.from(`${timestamp}.`, 'utf8'),
    rawBody
  ]);

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload)
    .digest();

  const matched = signatures.some((candidate) => {
    if (!/^[a-f0-9]{64}$/i.test(candidate)) return false;
    const candidateBuf = Buffer.from(candidate, 'hex');
    return (
      candidateBuf.length === expected.length &&
      crypto.timingSafeEqual(candidateBuf, expected)
    );
  });

  if (!matched) {
    return { valid: false, reason: 'Assinatura criptográfica HMAC-SHA256 não confere.' };
  }

  return { valid: true };
}

export interface BillingWebhookResult {
  handled: boolean;
  action: 'plan_upgraded' | 'plan_downgraded' | 'invoice_recorded' | 'ignored';
  familyId?: string;
  subscriptionId?: string;
  error?: string;
}

export function processStripeWebhookEvent(
  event: any,
  db: {
    families: any[];
    billingEvents?: any[];
  }
): BillingWebhookResult {
  if (!event || !event.type || !event.id) {
    return { handled: false, action: 'ignored', error: 'Evento Stripe malformado.' };
  }

  // Idempotência básica de eventos
  if (!db.billingEvents) {
    db.billingEvents = [];
  }
  const alreadyProcessed = db.billingEvents.some((ev: any) => ev.id === event.id);
  if (alreadyProcessed) {
    return { handled: true, action: 'ignored', error: 'Evento já processado anteriormente (idempotente).' };
  }

  const obj = event.data?.object;

  switch (event.type) {
    case 'checkout.session.completed': {
      const familyId = obj?.client_reference_id || obj?.metadata?.familyId;
      // Checkout completion alone does not prove payment was settled.
      if (obj?.mode !== 'subscription' || !['paid', 'no_payment_required'].includes(obj?.payment_status)) {
        db.billingEvents.push({ id: event.id, type: event.type, familyId, handledAt: new Date().toISOString() });
        return { handled: true, action: 'ignored', familyId, error: 'Checkout ainda não possui status de pagamento elegível.' };
      }
      if (!familyId) {
        db.billingEvents.push({ id: event.id, type: event.type, handledAt: new Date().toISOString() });
        return { handled: true, action: 'ignored', error: 'Sessão sem vínculo familiar.' };
      }
      const family = db.families.find((f: any) => f.id === familyId);
      if (family) {
        family.planTier = 'premium';
        family.stripeSubscriptionStatus = 'active';
      }
      db.billingEvents.push({ id: event.id, type: event.type, familyId, handledAt: new Date().toISOString() });
      return { handled: true, action: 'plan_upgraded', familyId };
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const familyId = obj?.metadata?.familyId;
      const status = obj?.status; // active, past_due, canceled, trialing
      if (familyId) {
        const family = db.families.find((f: any) => f.id === familyId);
        if (family) {
          if (status === 'active' || status === 'trialing') {
            family.planTier = 'premium';
            family.stripeSubscriptionStatus = 'active';
          } else if (status === 'past_due') {
            family.stripeSubscriptionStatus = 'past_due';
          } else if (status === 'canceled' || status === 'unpaid') {
            family.planTier = 'free';
            family.stripeSubscriptionStatus = 'inactive';
          }
        }
      }
      db.billingEvents.push({ id: event.id, type: event.type, familyId, handledAt: new Date().toISOString() });
      const action = status === 'active' || status === 'trialing' ? 'plan_upgraded' : (status === 'canceled' || status === 'unpaid' ? 'plan_downgraded' : 'ignored');
      return { handled: true, action, familyId };
    }

    case 'customer.subscription.deleted': {
      const familyId = obj?.metadata?.familyId;
      if (familyId) {
        const family = db.families.find((f: any) => f.id === familyId);
        if (family) {
          family.planTier = 'free';
          family.stripeSubscriptionStatus = 'inactive';
        }
      }
      db.billingEvents.push({ id: event.id, type: event.type, familyId, handledAt: new Date().toISOString() });
      return { handled: true, action: 'plan_downgraded', familyId };
    }

    case 'invoice.paid': {
      const familyId = obj?.metadata?.familyId;
      db.billingEvents.push({ id: event.id, type: event.type, familyId, handledAt: new Date().toISOString() });
      return { handled: true, action: 'invoice_recorded', familyId };
    }

    case 'invoice.payment_failed': {
      const familyId = obj?.metadata?.familyId;
      if (familyId) {
        const family = db.families.find((f: any) => f.id === familyId);
        if (family) {
          family.stripeSubscriptionStatus = 'past_due';
        }
      }
      db.billingEvents.push({ id: event.id, type: event.type, familyId, handledAt: new Date().toISOString() });
      return { handled: true, action: 'plan_downgraded', familyId };
    }

    default: {
      db.billingEvents.push({ id: event.id, type: event.type, handledAt: new Date().toISOString() });
      return { handled: true, action: 'ignored' };
    }
  }
}
