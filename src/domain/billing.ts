export type BillingCycle = 'monthly' | 'yearly';

export function isBillingCycle(value: unknown): value is BillingCycle {
  return value === 'monthly' || value === 'yearly';
}

/** Only sandbox API keys are allowed until the production release gates are approved. */
export function isStripeTestSecret(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const secret = value.trim();
  return secret.startsWith('sk_test_') || secret.startsWith('rk_test_');
}

export function isValidStripeIdempotencyKey(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{16,100}$/.test(value);
}

/** Namespaced deterministic key prevents duplicate Checkout Sessions on retries. */
export function buildStripeCheckoutIdempotencyKey(
  familyId: string,
  cycle: BillingCycle,
  requestKey: string
): string {
  if (!familyId.trim() || !isBillingCycle(cycle) || !isValidStripeIdempotencyKey(requestKey)) {
    throw new Error('Invalid Stripe checkout idempotency input.');
  }
  return `rotina-magica-checkout-${familyId}-${cycle}-${requestKey}`;
}

/**
 * Stripe return URLs must remain on the configured application origin. This
 * prevents a misconfigured environment variable from turning Checkout into an
 * open redirect. Production requires HTTPS; localhost HTTP is only for dev.
 */
export function isSafeStripeReturnUrl(
  candidate: unknown,
  appUrl: unknown,
  nodeEnv: unknown
): candidate is string {
  if (typeof candidate !== 'string' || !candidate.trim() || typeof appUrl !== 'string' || !appUrl.trim()) {
    return false;
  }
  try {
    const base = new URL(appUrl);
    const target = new URL(candidate);
    const validProtocol = (url: URL) => url.protocol === 'https:' || url.protocol === 'http:';
    if (!validProtocol(base) || !validProtocol(target)) return false;
    if (base.username || base.password || base.search || base.hash) return false;
    if (target.username || target.password || target.hash) return false;
    if (target.origin !== base.origin) return false;
    if (nodeEnv === 'production' && (base.protocol !== 'https:' || target.protocol !== 'https:')) return false;
    if (base.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

/** Stripe webhook delivery is at-least-once and can be out of order. */
export function shouldApplyStripeEvent(lastAppliedCreated: unknown, incomingCreated: unknown): boolean {
  return typeof lastAppliedCreated === 'number' &&
    Number.isFinite(lastAppliedCreated) &&
    typeof incomingCreated === 'number' &&
    Number.isFinite(incomingCreated) &&
    incomingCreated > 0 &&
    incomingCreated >= lastAppliedCreated;
}


/** Only redirect to Stripe-hosted Checkout, never to an arbitrary HTTPS URL. */
export function isSafeStripeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'checkout.stripe.com' &&
      (url.port === '' || url.port === '443') &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}


/** Stripe Customer Portal sessions use Stripe's dedicated billing host. */
export function isSafeStripePortalUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'billing.stripe.com' &&
      (url.port === '' || url.port === '443') &&
      !url.username &&
      !url.password;
  } catch {
    return false;
  }
}

/**
 * Resolve a family for a signed Stripe event without allowing metadata to
 * override an existing Stripe customer association. If both identifiers are
 * present, they must point to the same family.
 */
export function resolveStripeWebhookFamily<T extends { id: string; stripeCustomerId?: string | null }>(
  families: T[],
  metadataFamilyId: unknown,
  customerId: unknown
): T | undefined {
  const familyId = typeof metadataFamilyId === 'string' && metadataFamilyId.length > 0
    ? metadataFamilyId
    : undefined;
  const stripeCustomerId = typeof customerId === 'string' && customerId.length > 0
    ? customerId
    : undefined;

  if (stripeCustomerId) {
    const byCustomer = families.find((family) => family.stripeCustomerId === stripeCustomerId);
    if (!byCustomer) return undefined;
    return familyId && byCustomer.id !== familyId ? undefined : byCustomer;
  }
  return familyId ? families.find((family) => family.id === familyId) : undefined;
}
