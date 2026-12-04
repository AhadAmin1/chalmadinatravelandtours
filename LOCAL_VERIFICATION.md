# Local Verification Record — 2026-12-04

## Firebase credential audit

- `firebase-portal/.env` exists, is ignored by `firebase-portal/.gitignore` (`.env*`), and is not tracked.
- The environment file has no `FIREBASE_SERVICE_ACCOUNT_JSON` entry. The current process has no `GOOGLE_APPLICATION_CREDENTIALS` setting; the standard Windows ADC file is absent; no service-account JSON filename was found inside the repository.
- The web Firebase config and `.firebaserc` default alias match the current project. That project is treated as production.
- `GET /api/admin/firebase-status` returns HTTP 200 JSON with `status: "not_configured"`. The Admin settings panel displays **Not Configured**.
- When configured, the status endpoint performs read-only Auth project-config and Firestore collection-metadata checks. It returns the project ID, no user records, and writes nothing.
- A separate isolated server on port 3111 used a deliberately invalid test-only credential string. `GET /api/admin/firebase-status` returned HTTP 200 JSON with `status: "connection_failed"`; this verifies only the failure branch and did not contact Firebase. The regular website server on port 3100 remained on the no-credential configuration.
- `VITE_FIREBASE_SERVICE_ACCOUNT_JSON` is explicitly rejected by Vite configuration. Keep the actual key only in the ignored server-side `.env`; the client receives no service-account data.

## How to configure the service account safely (Roman Urdu)

1. Firebase Console mein **usi project** ko kholein jo `.firebaserc` aur app config mein hai. Project ID `chalmadinatravelandtours-8da14` hona chahiye.
2. **Project settings → Service accounts → Firebase Admin SDK** par jaa kar **Generate new private key** chunein. Official Firebase hidayat: [Admin SDK setup](https://firebase.google.com/docs/admin/setup).
3. Download hui JSON file ko repository se bahar secure folder mein rakhein. Isay GitHub, frontend config, `VITE_*`, ya chat mein share na karein.
4. PowerShell mein `firebase-portal` folder khol kar neeche wala script chalayein. Yeh project ID match check karta hai aur JSON ko sirf ignored `.env` mein likhta hai; key console par print nahi hoti:

   ```powershell
   $serviceAccountPath = Read-Host 'Downloaded service-account JSON ka full path'
   $serviceAccount = Get-Content -LiteralPath $serviceAccountPath -Raw | ConvertFrom-Json
   if ($serviceAccount.project_id -ne 'chalmadinatravelandtours-8da14') { throw 'Project ID match nahi karta.' }
   $serviceAccountJson = $serviceAccount | ConvertTo-Json -Compress
   $envPath = Join-Path (Get-Location) '.env'
   $lines = @(Get-Content -LiteralPath $envPath | Where-Object { $_ -notmatch '^\s*FIREBASE_SERVICE_ACCOUNT_JSON\s*=' })
   $lines += "FIREBASE_SERVICE_ACCOUNT_JSON='$serviceAccountJson'"
   [System.IO.File]::WriteAllLines($envPath, [string[]]$lines, [System.Text.UTF8Encoding]::new($false))
   Remove-Variable serviceAccountPath, serviceAccount, serviceAccountJson, envPath, lines
   ```

5. Server ko `Ctrl+C` se rok kar `npm run dev` se dobara chalayein. Admin Dashboard → **SMTP & Emails** mein Firebase status **Connected** hona chahiye. Agar **Connection Failed** aaye to Firebase Auth aur Firestore permissions check karein. Private key yahan paste na karein.

## Isolated emulator setup and current blocker

- `firebase.json` pins Auth emulator to port 9099 and Firestore emulator to 8080. Emulator support ke liye Firebase SDK client/server switches add kiye gaye hain.
- Safe start command: `firebase emulators:start --only auth,firestore --project demo-chal-madina-admin-local`. This uses an explicit demo ID, not the production alias.
- Firebase CLI 15.37.0 is present. The emulator command was attempted, then stopped before startup because this machine has no Java executable (`Could not spawn java -version`). Emulator binaries were not cached. No production data was read or changed by that attempt.
- Once Java is installed, emulator server environment should use `PORT=3110`, `FIREBASE_PROJECT_ID=demo-chal-madina-admin-local`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`, `VITE_USE_FIREBASE_EMULATOR=true`, `VITE_FIREBASE_PROJECT_ID=demo-chal-madina-admin-local`, and `VITE_HMR_PORT=24680`. These must be set only in the emulator shell.
- Because Java was unavailable and no service-account key exists, user View/Edit/Delete/Block/Unblock/Archive/Restore/session-revoke mutations could not be functionally run against an emulator. The direct production-target smoke checks fail closed with 503 and do not mutate data.

## API routing and response checks

PowerShell requests were sent to the combined server at `http://127.0.0.1:3100` and the standalone Vite proxy at `http://127.0.0.1:5173`. Checked responses used `Content-Type: application/json; charset=utf-8` and parsed as JSON.

| Endpoint / action | HTTP | Result |
|---|---:|---|
| `GET /api/health` | 200 | JSON health response |
| `GET /api/admin/firebase-status` | 200 | `not_configured` JSON; no secret values |
| `GET /` | 200 | Website HTML served by the combined Express + Vite server |
| Unknown `/api` route | 404 | `API_ROUTE_NOT_FOUND` JSON |
| Malformed JSON body | 400 | `INVALID_JSON` JSON |
| Invalid admin key | 401 | Authentication error JSON |
| Existing admin key claim | 409 | Existing key reported; no change made |
| Optional server Admin user-profile API without credentials | 503 | `FIREBASE_ADMIN_NOT_CONFIGURED`; this Admin SDK endpoint does not read data |
| Admin user edit/delete/block/unblock/archive/restore/session-revoke requests without credentials | 503 | `FIREBASE_ADMIN_NOT_CONFIGURED`; all fail closed before mutation |
| `/api/admin/send-email` without credentials | 503 | `FIREBASE_ADMIN_NOT_CONFIGURED`; no email sent |
| `/api/email/send` with an empty body | 400 | `INVALID_RECIPIENT`; no email sent |
| `GET /api/flights/search` without required fields | 400 | Validation JSON; no provider call |

The same JSON behavior was verified through Vite’s `/api` proxy. The HTTP checks inspected status and `Content-Type: application/json; charset=utf-8`, then parsed the bodies as JSON. The Google Flights formula remains `Math.round(originalFarePkr * 0.01)` once.

## SMTP and customer payment flows

- SMTP host/user/password variables are present in the ignored `.env`; values were not printed. A Nodemailer `verify()` check made no email send and failed with DNS error code `EDNS` in the restricted network.
- No authorized test recipient was supplied, so no payment approval/rejection or SMTP test email was sent. Delivery and recipient acceptance remain unverified.
- The client payment ledger now displays the recorded rejection reason. Resubmitting creates a new pending payment record for the same booking and leaves the rejected record/reason intact. The existing Firestore rules permit an owner to create their own pending payment; no broader customer update permission was added.
- The Admin dashboard's **View** button uses the signed-in admin's Firebase client session to read the existing profile, bookings, and payments through Firestore rules; it does not call the privileged Admin Auth API. This path was reviewed in source but could not be exercised with a signed-in admin session on this machine.
- Type-check and production build pass for these changes. Live Firestore rule evaluation and browser account flows await the emulator or an isolated test project.

## Admin Public Pages removal

- Removed the Admin Dashboard's localStorage-only Public Pages manager, navigation item, tab type, component state, and unused default/read/write helpers.
- Customer-facing routes such as Home, Umrah Packages, Hajj, Hotels, Buses, Tours, Flights, About, and Contact remain in `src/App.tsx`.
- Existing `chal_madina_admin_public_pages_v1` values in browser localStorage were not deleted; the app no longer reads or writes them.
- Direct requests to `/`, `/umrah-packages`, `/custom-builder`, `/hajj-services`, `/hotels`, `/buses`, `/international-tours`, `/flight-ticketing`, `/about-us`, `/contact`, and `/admin` returned HTTP 200 HTML from localhost:3100. `/admin/pages` still loads the SPA shell but now resolves to Admin Overview because `pages` is no longer a valid admin tab.
- After removal, `npm run lint` and `npm run build` passed, all 15 unit tests passed, and a repository search found no remaining Public Pages manager code references.

## Admin promo banners

- Root cause: Admin saved promo changes in `chal_madina_admin_promos_v1`, but `HomeView` rendered the hard-coded `PROMO_DEALS` array. In addition, `getStoredPromoDeals()` treated an intentionally empty saved list as “use defaults”.
- Homepage cards and checkout validation now read the Admin-managed list. Admin saves dispatch a same-tab event and browser `storage` events refresh another tab. An empty list hides the complete promo banner panel while leaving popular flight routes visible.
- Added a regression test that saves an empty Admin list and confirms it stays empty and broadcasts the update event. Unit tests now pass 15/15; lint, build, and `git diff --check` pass.

## Homepage edit issue

- Root cause: the SEO editor changed only document metadata, while the old Public Pages manager stored unrelated cards in browser localStorage; neither updated the visible homepage hero.
- Added **Admin → Homepage Content** fields for the visible hero heading, description, and three button labels. The Home page subscribes to `settings/homepage` and updates from the same content model.
- Production Firestore rules expose this non-sensitive copy for public reads and restrict writes to `isAdmin()`. In development, homepage content is read/saved only from browser-local preview storage and is not read from or written to the Firebase project. Save dispatches an event so the homepage updates immediately in the same browser.
- Type-check, production build, and Firestore rules lint passed. An authenticated Admin click/save was not run because no signed-in test session or emulator is available. No production document was written. For a future production release, deploy the app and its `settings/homepage` Firestore rule together after explicit authorization.

## Build and test results

- `npm run lint`: PASS.
- `node ./node_modules/eslint/bin/eslint.js firestore.rules`: PASS.
- Unit tests (`src/utils/pilgrimageLogic.test.ts`): 14 passed, 0 failed. A temporary test-process shim bypassed this Windows host's `os.userInfo()` ENOMEM and was removed afterward.
- `npm run build`: PASS. Existing warnings remain for a 1.54 MB main JavaScript chunk and the ineffective dynamic import of `AdminDashboardView.tsx`.
- `git diff --check`: PASS.
- `npm run dev`: started successfully and serves the portal at `http://localhost:3100`; the homepage returned 200 HTML and HMR uses port 24679. `npm run dev:ui -- --port 5173` also proxies API requests correctly.
- Port 3000 was held by PID 13552 (`node.exe`), serving Express with Vite HMR on 24678. It was left running; no process was terminated.

## Official bank account update

- Replaced the previous Meezan account details with the three supplied official bank accounts in `firebase-portal/src/data/pilgrimageData.ts`; the exact submitted account title, account number, and IBAN values are covered by a unit assertion.
- The booking payment selector and wallet both render the shared account list with copy buttons. Related customer-facing text now says official bank transfer.
- A source search found no old Meezan IBAN/account-number literal or old account label in `firebase-portal/src/`.
- Unit tests: 16 passed, 0 failed. The Windows `os.userInfo()` startup workaround used a temporary shim in the OS temp folder; it was removed after the run.
- `npm run lint`: PASS. `npm run build`: PASS, with existing large-chunk and ineffective dynamic-import warnings.
- Local HTTP checks at `http://127.0.0.1:3100`: `GET /` returned 200 HTML; `GET /api/health` returned 200 JSON; `GET /api/admin/firebase-status` returned 200 JSON with `not_configured` and no credential values.
- A fresh `npm run dev` attempt encountered `EADDRINUSE` because port 3100/HMR 24679 was already occupied. The existing localhost service answered the checks above; no process was terminated. No production Firebase operation or deployment was performed.

## JazzCash and EasyPaisa removal

- Direct localhost Vite module requests returned HTTP 200 JavaScript for checkout and wallet; neither served module contains JazzCash/EasyPaisa option labels.
- The payment-channel source now exposes only `raast_bank` and `card`. Validation rejects new JazzCash/EasyPaisa submissions; booking creation also rejects retired method values.
- Firestore rules were updated locally to deny creating new bookings/payment records with retired methods. Rules lint passed. The rules were not deployed; the Firebase Emulator was not used for this change, so rule evaluation against an emulator remains unverified.
- Existing transactions remain intact and keep their historical method labels. If a rejected legacy transaction is resubmitted, the form selects official bank transfer by default.
- `npm run lint`: PASS. `npm run build`: PASS (existing bundle-size/dynamic-import warnings only). Unit tests: 16 passed, 0 failed. `GET /api/health` at localhost:3100 returned HTTP 200 JSON.
- The `npm run dev` process was not restarted because port 3100 was already serving the local app; no other process was stopped. No production data or live rules were changed.
