# Chal Madina Travel & Tours — Project Context

## Repository overview

This repository contains two separate application stacks. The handover identifies `firebase-portal/` as the existing website to maintain. The root README also describes a separate `client/` + `admin/` + `server/` application. They have separate frontend, API, and data architectures; verify which stack a task concerns before editing.

## Firebase portal architecture

- Frontend: React 19, TypeScript, Vite, Tailwind CSS, Motion, React Router (`firebase-portal/src/App.tsx`, `src/components/`).
- Authentication and database: Firebase Authentication and Cloud Firestore (`src/lib/firebase.ts`, `src/services/firestoreService.ts`). The browser configuration identifies the Firebase project; it is public client configuration, not a service-account credential.
- Backend: Express server and Vite middleware in development, static `dist/` serving in production (`firebase-portal/server.ts`). Vercel API function entry is `firebase-portal/api/index.ts`; Vercel routing is in `vercel.json`.
- Firestore rules: `firebase-portal/firestore.rules`; collection/schema notes: `firebase-blueprint.json`; security review notes: `docs/security_spec.md`.
- Main booking flows: Umrah/custom package, Hajj, flights, wallet/payments, booking tracker, reviews, and admin studio. The app uses Firestore for core booking/payment/catalog records, but some recently added promo, Hajj scheme, public-page, and notification data uses browser `localStorage` and is not cross-device/admin synchronized.
- Admin promo management and homepage promo banners now use the same stored promo list. Deleting all promos keeps the list explicitly empty, hides the promo banner section, and makes those codes unavailable at checkout; the promo list remains browser-local.
- Flight search: `api/flights/search.ts` calls SerpApi Google Flights, returns an explicit error when no API key is configured, and applies `Math.round(originalFarePkr * 0.01)` once. Inspect the currently uncommitted flight UI/API changes before modifying them.
- Email: SMTP dispatch is implemented in `server.ts`, reading SMTP password only from server environment. SMTP settings metadata/templates are stored in Firestore. Actual delivery is unverified until valid server secrets and an authorized test recipient are configured.

## Admin access and user management

- Client role resolution in `src/services/firestoreService.ts` treats the verified primary admin email as admin and checks Firestore `agents` for other staff.
- Admin UI is `src/components/AdminDashboardView.tsx`. Its Users tab lists Firestore `/users` profiles and exposes view/edit, disable/enable, archive/restore, session revoke, and confirmed delete controls for the primary Super Admin.
- User View reads the signed-in admin's existing Firestore-authorized `/users`, `/bookings`, and `/payments` data through the browser client. It does not require Firebase Auth Admin access. Edit, lifecycle, session revocation, and delete use server-side Firebase Admin SDK APIs; authorization is restricted to the verified primary admin email. Delete revokes sessions, removes Firebase Authentication access, and marks the Firestore profile deleted while retaining bookings/payments. User actions and profile views are written to `adminAuditLogs`.
- The View panel shows the Firestore profile, bookings, payments, spending, and outstanding balance. It omits booking verification PINs and authentication secrets. Uploaded documents and internal notes are not included.
- Firebase ID-token verification checks revocation, so server-side service credentials are required for protected routes as well as privileged Auth/Firestore operations. Admin SDK calls fail closed until `FIREBASE_SERVICE_ACCOUNT_JSON` is configured.
- The Super Admin SMTP settings panel now shows Firebase Admin status. A read-only health check queries Auth project config and Firestore collection metadata; it returns no customer records and performs no writes. The service-account project ID is checked against the app project before SDK initialization.

## Payment and notification status

- Payment review and wallet updates are implemented as Firestore operations in `firestoreService.ts`; rejection reason is required in the admin UI.
- The payment notification UI used `/api/admin/send-email`, while the server only exposed `/api/email/send`. This URL mismatch has been fixed by registering the existing handler on both paths. Payment notifications and resend require a server-verified super-admin ID token, check the provider's `dispatched` response, and suppress repeat notifications for the same payment decision. SMTP status is super-admin-only. General email dispatch requires a verified Firebase ID token; customer accounts can send only to their own verified email. Admin email flows attach ID tokens.
- The local notification history is stored in browser `localStorage`, not in a shared Firestore audit/log collection. It is per-browser and can be lost; provider acceptance is not confirmed recipient delivery.
- SMS and WhatsApp delivery providers are not implemented/configured.

## Environment and local run

- Firebase portal setup: `cd firebase-portal`, install dependencies, configure local `.env` from `.env.example`, then `npm run dev` (port 3100 by default). Never copy production secrets into documentation or frontend variables. The separate `npm run dev:ui` Vite process proxies `/api` to Express at `127.0.0.1:3100` by default.
- Flight search requires server-side `SERPAPI_API_KEY`. SMTP requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and optionally `SMTP_FROM`. AI and optional Amadeus integrations use `GEMINI_API_KEY`, `AMADEUS_CLIENT_ID`, `AMADEUS_CLIENT_SECRET`, and `AMADEUS_ENV`.
- Admin SDK user management needs `FIREBASE_SERVICE_ACCOUNT_JSON` configured as a server-only secret with Firebase Auth and Firestore permissions. In Roman Urdu: Firebase Console mein Project Settings > Service Accounts se private key banayein; JSON ko sirf local ignored `.env` ya hosting ke server Secrets mein rakhein. Is JSON ko GitHub par upload na karein, `VITE_` prefix na lagayein, aur chat mein paste na karein.
- `firebase-portal/.env` is ignored by `firebase-portal/.gitignore` and is not tracked. Its key names were inspected without printing values; `FIREBASE_SERVICE_ACCOUNT_JSON` is absent. No `GOOGLE_APPLICATION_CREDENTIALS` path or default ADC file was found. Verify Firebase project/environment before any data-changing test. Do not run destructive tests against production.
- `firebase-applet-config.json` and `.firebaserc` point to the same Firebase project; the handover identifies this portal as the production site. Treat that Firebase project as production. No Firestore data-changing test was run.
- Auth/Firestore Emulator support is available only when explicitly enabled using `FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_PROJECT_ID`, and the matching `VITE_USE_FIREBASE_EMULATOR` variables. `firebase.json` pins local Auth and Firestore emulator ports; the production alias remains unchanged.
- The independent root-stack setup is documented in `README.md`; its API uses MongoDB, not the Firebase portal database.

## Current review findings (2026-12-04)

### Verified from source

- The Admin Dashboard's localStorage-only **Public Pages** management system (add, show/hide, and remove page cards) has been removed. Actual customer-facing website routes remain in place. Existing `chal_madina_admin_public_pages_v1` browser localStorage values are left untouched and are no longer read or changed by the app.
- A separate **Homepage Content** Admin tab edits the homepage hero headline, description, and three CTA labels. Production content uses public-read/admin-write `settings/homepage`; local development reads and saves a browser-local preview only and does not access this Firebase document.

- Existing branding and multi-section customer/admin portal are present.
- Firebase Auth and Firestore client integration and restrictive per-collection rules exist.
- Firestore rules cover bookings, wallets, payments, tracker records, packages, flights, reviews, agents, admins, users, SEO, and SMTP metadata.
- Payment review and mandatory rejection reason UI exist.
- Customer payment history now displays a rejection reason and offers a replacement proof submission for eligible rejected bank/card payments. It creates a new pending record and retains the rejected record for history; Firestore rules permit only the existing owner to create their own pending payment.
- Server-side SMTP transport exists, but credentials are not present in the checked-in example and real delivery has not been verified.
- User lifecycle APIs and Super Admin controls exist in code, but authenticated Admin SDK calls have not been tested because no `FIREBASE_SERVICE_ACCOUNT_JSON` was found in the local environment key list.
- Current flight search frontend/API changes are uncommitted. The Vercel function implementation exists; localhost route wiring and live provider behavior must be verified separately.
- The root repository already had uncommitted edits in the Firebase portal before this review. Preserve them.

### Local verification performed (2026-12-04)

The latest direct API matrix and remaining limits are recorded in `LOCAL_VERIFICATION.md`.

- `npm run dev` now starts the combined Express + Vite server with Node's built-in TypeScript stripping, avoiding the Windows `tsx`/`os.userInfo()` startup failure. Default portal URL is `http://localhost:3100`.
- `npm run dev:ui -- --port 5173` starts standalone Vite; its `/api` proxy to Express was exercised successfully.
- PowerShell HTTP checks against both origins returned parseable `application/json` for health, malformed JSON, unknown routes, admin key/session routes, email routes, user lifecycle routes, and flight routes. Missing Firebase Admin credentials produce explicit HTTP 503 JSON instead of HTML or false success.
- A fresh `npm run dev` run served the homepage from `http://localhost:3100` with HTTP 200. With no service-account key, user profile/lifecycle requests failed closed as `FIREBASE_ADMIN_NOT_CONFIGURED`; no customer records were changed. A separate invalid-credential startup returned the `connection_failed` status JSON branch without contacting Firebase.
- `npm run lint`: PASS. `npm run build`: PASS (Vite still reports the existing large-chunk and ineffective dynamic import warnings).
- Existing unit suite: 14/14 PASS using a temporary test-process shim for the Windows `os.userInfo()` issue. The shim was removed after the run and is not part of the app.
- Port 3000 was held by PID 13552 (`node.exe`), identified over PowerShell as Express with Vite HMR on 24678. It was left running. The Firebase portal uses 3100 and HMR WebSocket port 24679.
- The Firebase project is treated as production. The Firebase Admin status endpoint reports `not_configured` as structured JSON. No Firestore data-changing operation, email delivery, or valid third-party flight search was made.
- Firebase CLI 15.37.0 is installed, but Auth/Firestore emulator startup was blocked because no Java executable is installed. The command used the isolated `demo-chal-madina-admin-local` project ID; it did not connect to production.
- SMTP variables are present in the ignored server `.env`; a no-send Nodemailer `verify()` check failed with DNS code `EDNS` in this restricted network. No test email was sent.

Customer/admin sign-in, the live Firebase read path in a browser, Firestore booking/payment/package mutations, actual SMTP delivery, live SerpApi results, and production end-to-end workflows remain unverified. A successful build alone is not presented as functional verification.

### Remaining high-priority work

1. Configure `FIREBASE_SERVICE_ACCOUNT_JSON` using the Roman Urdu steps in `LOCAL_VERIFICATION.md`, then test lifecycle APIs with Firebase Emulator or an isolated test project.
2. Move notification history from browser storage into a protected persistent log; add deduplication and accurate provider-accepted/delivered states.
3. Configure SMTP server secrets and test delivery only to an authorized test address. Keep SMTP password out of Firestore and browser payloads.
4. Replace business settings held only in localStorage with Firestore-backed admin-managed records where intended.
5. Verify the localhost flight-search route, server-side SerpApi configuration, and fare refresh before a booking confirmation workflow.
6. Install a Java runtime before starting Firebase Auth/Firestore emulators on this machine; then use the explicit demo project and emulator environment variables in `LOCAL_VERIFICATION.md`.
## Official bank accounts

- The supplied Bank AL Habib, UBL, and Bank Makramah details are centralized in `firebase-portal/src/data/pilgrimageData.ts` as `OFFICIAL_BANK_ACCOUNTS`.
- A shared `OfficialBankAccounts` component renders account title, branch, account number, and IBAN with copy buttons in booking checkout and the customer wallet. The old Meezan account number and IBAN were removed; payment labels and related promo wording now use generic official bank-transfer wording.
- This is static customer-facing payment information. No Firebase records, customer data, or live website were changed. Regression coverage asserts the three supplied accounts and their availability in the bank-transfer channel.

## Retired mobile wallet payment methods

- JazzCash and EasyPaisa were removed from `ONLINE_PAYMENT_CHANNELS`; checkout and wallet now offer official bank transfer and card only.
- Booking creation, wallet top-up, and rejected-proof resubmission paths use the active `OnlinePaymentMethod` type. Legacy values are rejected by validation and booking creation. Local Firestore rules also reject new booking/payment documents that select the retired methods.
- Legacy method values and display labels remain only to read historical transactions. No customer records were deleted or rewritten. Firestore rules were changed locally and were not deployed to the production project.
