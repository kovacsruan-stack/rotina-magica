# Production release checklist

This checklist is deliberately conservative. A green build is necessary, but it is not proof of production readiness.

## Managed database and tenant isolation
- [ ] Follow `docs/POSTGRESQL_MIGRATION_PLAN.md`; do not treat `db/schema.sql` as a drop-in replacement for the JSON store.
- [ ] Choose the managed PostgreSQL provider and configure credentials in the hosting secret manager only.
- [ ] Reconcile every runtime field, enum, ID format, session, password-reset record and Stripe event with versioned SQL migrations.
- [ ] Run a dry-run import against a disposable database; compare row counts, foreign-key integrity and family-level ownership before any production cutover.
- [ ] Prove tenant isolation with integration tests against the actual runtime database role, including checks that privileged credentials cannot accidentally expose cross-family data.
- [ ] Verify transactional invariants under concurrency: duplicate mission completion, reward redemption, star ledger and duplicate Stripe webhook delivery.
- [ ] Test backup restoration and rollback before routing production traffic to PostgreSQL.

## Automated validation
- [ ] Use Node.js `>=20.19.0` (declared in `package.json`) and install dependencies in a clean environment with `npm ci` from the committed lockfile.
- [ ] Run `npm audit --audit-level=high`, `npm test`, `npm run lint`, and `npm run build` against the exact release commit. CI is manual-only (`workflow_dispatch`) to avoid unplanned GitHub Actions usage; explicitly run it when budget is available and retain the run URL and commit SHA.
- [ ] Fix failures and record the commit SHA and run URLs.
- [ ] Confirm the client bundle contains no server secrets.

## Stripe sandbox
- [x] Create monthly and yearly recurring **test-mode** Prices for BRL, EUR, and USD in the intended Stripe account (catalog created; see `docs/STRIPE_ENVIRONMENT_MATRIX.md`).
- [x] Create a separate live catalog under explicit authorization; this does not authorize activating live checkout.
- [ ] Independently verify amounts, currencies, and intervals against the product page and run checkout in sandbox.
- [ ] Configure `STRIPE_SECRET_KEY=sk_test_...` and the matching test webhook signing secret in the hosting secret store; never commit or paste secrets into chat.
- [ ] Configure `STRIPE_PRICE_BR_MONTHLY_ID`, `STRIPE_PRICE_BR_YEARLY_ID`, `STRIPE_PRICE_EUR_MONTHLY_ID`, `STRIPE_PRICE_EUR_YEARLY_ID`, `STRIPE_PRICE_USD_MONTHLY_ID`, and `STRIPE_PRICE_USD_YEARLY_ID`.
- [ ] Set success/cancel URLs to the exact deployed origin.
- [ ] Configure the webhook at `/api/billing/webhook` for the event types the server handles.
- [ ] Test successful checkout, cancellation, invalid webhook signatures, duplicate event delivery, and billing portal access.
- [ ] Verify client-supplied currency and Price IDs cannot change the server-selected price.
- [ ] Verify missing/invalid configuration fails closed without creating checkout sessions.

## Regional pricing and language
- [ ] Confirm trusted country headers from the real hosting provider; localhost usually falls back to Brazil.
- [ ] Test Brazil, Portugal, Germany, United States, Canada, and an unknown country.
- [ ] Test language selection separately from currency selection; country is not a reliable proxy for preferred language.
- [ ] Confirm the price displayed to the user matches the Stripe Price ID and billing interval.
- [ ] Verify safe fallback when country headers are absent or invalid.

## Data, privacy, and operations
- [ ] Replace JSON-file persistence with a managed database before multi-instance or commercial production use.
- [ ] Validate family/tenant isolation, migrations, backups/restores, and data export/deletion end to end.
- [ ] Review child-data consent, retention, privacy notice, and support processes with qualified counsel.
- [ ] Configure a verified email sender and test password-reset delivery, expiry, and single-use tokens.
- [ ] Simulate both HTTP rejection and network failure from the email provider; confirm the undelivered reset token is invalidated and no token or full email address appears in logs.
- [ ] Verify password inputs above 256 characters are rejected before expensive password hashing and malformed stored scrypt encodings are never treated as canonical.
- [ ] Configure monitoring, error reporting, uptime checks, alerting, and incident response.
- [ ] Verify HTTPS, production CSP/security headers, environment separation, and secret rotation.
- [ ] Run end-to-end tests on desktop and mobile, including accessibility and localization.
- [ ] Complete human review of the PR before merging; deploy gradually and verify rollback.

## Release gate
Do not enable live Stripe keys or accept real payments until sandbox checkout, webhook processing, persistent storage, privacy, and operational checks have passed. Keep evidence for each completed item.
