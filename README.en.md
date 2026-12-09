# Rotina Mágica

A web application that helps families organize children's routines through playful missions, stars, rewards, and guardian supervision.

## Documented experience and features

- Lumi mascot with expressive states and contextual messages.
- Kokoro TTS voice synthesis with Web Speech API fallback.
- Read-aloud tasks in Portuguese and English.
- Guardian dashboard for managing child profiles, missions, and rewards.
- Auditable star and redemption history.
- Guardian approval for administrative actions.
- Responsive interface, PWA support, and reduced-motion preferences.
- Privacy features for data export and account deletion.

## Architecture and technologies

- React 19, TypeScript, Tailwind CSS v4, and Vite.
- Node.js/Express API.
- Optional Python/FastAPI voice service using Kokoro TTS.
- Local JSON persistence for development/tests only, with an in-process write queue and atomic file replacement. PostgreSQL/Supabase is planned, but its adapter is not connected to the active store. The server refuses to start with `NODE_ENV=production`.

## Run locally

```bash
npm install
npm run dev
```

To run the web interface without the voice service, see the `dev:web` and `dev:no-tts` scripts. The Kokoro service has separate instructions in `tts-kokoro/README.md`.

## Privacy and security

The product handles information about children and guardians. Before public release or use with real users, validate guardian authentication, family-level isolation, retention, deletion, backups, and image handling. Never commit real child/family data, tokens, or database files.

## Status

Work in progress. The described features reflect repository documentation; availability and operational security must be confirmed in a controlled environment.

## AI-assisted development (Vibecoding)

This project is built using Vibecoding, an AI-assisted software development approach. AI tools support solution exploration, implementation, refactoring, documentation, and testing. Requirements, architecture decisions, code review, technical validation, and accountability for the result remain under human direction. AI assistance does not replace tests, security review, or functional validation.

## Languages

- [Português (Brasil)](README.pt-BR.md)
- [English](README.en.md)

## Documentation index

Browse the [English documentation index](docs/README.en.md) or the [Portuguese index](docs/README.md) for project structure, local development, testing, Kokoro TTS, operational boundaries, and privacy guidance.
