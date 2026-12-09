# Documentation — Rotina Mágica

Documentation index for the children's routine application with the Lumi mascot, guardian dashboard, missions, stars, rewards, and voice synthesis.

## Start here

| Goal | Document |
|---|---|
| Understand the product and documented features | [Main README](../README.md) |
| Review current status and limitations | [Project status](../PROJECT_STATUS.md) |
| Review upcoming work | [Roadmap](../ROADMAP.md) |
| Review security controls | [Security policy](../SECURITY.md) |
| Configure and run the application | [Main README — local development](../README.md#3-comandos-de-inicializacao-e-desenvolvimento) |
| Configure Kokoro voice service | [Kokoro TTS service](../tts-kokoro/README.md) |

## Project structure

### Web application
- `src/App.tsx` — main application composition.
- `src/components/` — child experience, guardian dashboard, authentication, Lumi mascot, and modals.
- `src/domain/` — business rules, security, templates, localization, and domain types.
- `src/i18n/` — internationalization.
- `src/utils/` — speech, audio, and photo processing.
- `public/` — icons, images, PWA manifest, and service worker.

### Backend and services
- `server.ts` — HTTP server and endpoint composition.
- `server/` — persistence, region, billing, email, Kokoro supervision, and tests.
- `tts-kokoro/` — Python/FastAPI voice synthesis service.
- `scripts/` — startup and browser smoke tests.
- `data/` — local data directory; do not commit real user data.

### CI and configuration
- `.github/workflows/ci.yml` — CI workflow.
- `package.json` — scripts and dependencies.
- `vite.config.ts` and `tsconfig.json` — build and TypeScript configuration.
- `.env.example` — expected variable names, without secret values.

## Validation

Check the current scripts in `package.json`. Documented commands include:

```bash
npm test
npm run lint
npm run build
npm run test:browser-smoke
```

The browser smoke test requires Chromium/Playwright. The Kokoro service has its own Python dependencies and setup.

## Operational boundaries and privacy

- The README states that JSON storage is intended for single-instance development/testing and that the server refuses to start with `NODE_ENV=production` until durable persistence is connected.
- Do not use real child or family data in test environments without appropriate controls and authorization.
- Before public release or real-world use, validate guardian authentication, family isolation, retention, deletion, backups, and image handling.
- Never commit secrets, tokens, database files, or personal data.
- The existence of a Supabase schema or client does not prove it is the active data store.
- Features described in READMEs must be verified against code and a controlled environment before being represented as operational.

## Maintenance conventions

1. Update this index when relevant documents or areas are added.
2. Preserve paths used by imports, scripts, CI, and deployment.
3. Do not move `server.ts`, migrations, schemas, or runtime directories without dependency analysis.
4. Distinguish implemented functionality, experiments, plans, and unvalidated integrations.
5. Keep Vibecoding transparent: AI may assist implementation and documentation, while review, decisions, testing, and technical accountability remain human responsibilities.

## Contributor and agent instructions

Read the repository-specific [AGENTS.md](../AGENTS.md) before changing code, documentation, or infrastructure. It defines the project scope, validation commands, security boundaries, generated-file policy, and safe structural-change criteria.
- [Repository structure map](REPOSITORY_MAP.md) — directory responsibilities and maintenance guidance.

## Repository structure

- [Directory map](REPOSITORY_MAP.md) — overview of the application, backend, and voice service.
- [Directory guide](REPOSITORY_DIRECTORY_GUIDE.md) — folder purposes and service/data boundaries.
- [Root file catalog](ROOT_FILE_CATALOG.md) — purpose of root configuration and entry-point files.
