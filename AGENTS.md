# Project Instructions

## Repository layout

- `firebase-portal/` is the standalone Firebase travel portal described in the handover and the current focus for production-related work.
- `client/`, `admin/`, and `server/` are a separate React/Vite + Express/MongoDB platform. Do not assume they share data or authentication with `firebase-portal/`.

## Working rules

- Work locally. Never push, deploy, or modify the live site unless the user explicitly changes this instruction.
- Inspect Git status and diffs before editing. Existing user changes are intentional: preserve them and make narrow patches.
- Keep secrets out of source, logs, documentation, and frontend bundles. Never print `.env` contents.
- Do not use production Firebase data for destructive tests. Prefer the Firebase Emulator or isolated test projects/accounts.
- Preserve the existing React, TypeScript, Firebase, Firestore, and Express architecture unless a necessary change is documented.
- Report functional verification only when it was actually performed. A successful TypeScript check or build is not proof of end-to-end behavior.
- Update `PROJECT_CONTEXT.md` when architecture, features, setup, or known limitations materially change.

## Firebase portal notes

- Main frontend: `firebase-portal/src/App.tsx` and `firebase-portal/src/components/`.
- Firestore access: `firebase-portal/src/services/firestoreService.ts`; rules: `firebase-portal/firestore.rules`.
- Local Express/Vite backend: `firebase-portal/server.ts`; Vercel API functions: `firebase-portal/api/`.
- Firebase browser configuration in `firebase-applet-config.json` contains public client configuration. Keep Admin SDK credentials server-side only.
- User-facing operating instructions should be simple and in Roman Urdu.
