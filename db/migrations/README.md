# PostgreSQL migrations

## Current baseline

`001_runtime_compatible_baseline.sql` is an initial schema for a **new, disposable PostgreSQL database**. It deliberately uses `TEXT` identifiers to preserve the string IDs currently emitted by the JSON store and adds tables for sessions, password-reset tokens, and processed Stripe event IDs.

**It has not been executed or validated against a PostgreSQL server.** Treat it as a review candidate, not a production migration. The file uses `CREATE TABLE IF NOT EXISTS` for convenience on an empty database; that does not upgrade an existing incompatible table. Never point it at an existing database as a shortcut.

## Required sequence

1. Preserve a protected backup of the JSON store and record its SHA-256.
2. Run `npm run audit:store` against a copy of the JSON store. Resolve all structural errors and warnings before import.
3. Create an isolated, disposable PostgreSQL database.
4. Review and run the baseline migration against that empty database using a PostgreSQL client.
5. Verify the schema and constraints, including the trigger behavior for the `all` sentinel in missions/rewards.
6. Add a repository adapter with parameterized queries and explicit transactions. Keep JSON as the development store until feature parity is proven.
7. Add integration tests for concurrent mission approval, duplicate star transactions, concurrent redemptions, Stripe event deduplication, and attempts to cross family boundaries.
8. Implement a dry-run importer with per-collection counts, duplicate and orphan reports, deterministic checksums, and no secret values in logs.
9. Import only into disposable staging first. Compare counts and business invariants before considering a production cutover.
10. Design tenant enforcement for the actual Express authentication model. Do not assume Supabase `auth.uid()` is set by an ordinary PostgreSQL connection.

## Transaction and ledger requirements

- Every write must derive the family ID from the authenticated server-side session, never trust a client-supplied family ID.
- Use SQL parameters for all values.
- Keep mission approval and its star-ledger insertion in the same transaction.
- Enforce unique/idempotent business references at the database layer.
- Keep ledger history auditable; corrections should be compensating entries rather than silently rewriting historical transactions.
- Check available balance and redemption limits under concurrency-safe locks or equivalent atomic constraints.
- Deduplicate Stripe events in the same transaction as the subscription state update.
- Never log credentials, session tokens, reset tokens, child details, or complete database rows.

## Not done yet

No PostgreSQL connection, runtime adapter, data import, production secrets, RLS policy rollout, or live billing has been configured by adding this SQL file. Those require a real staging database, tests, and explicit review.
