# Chal Madina Firestore Security Specification

## 1. Core Data Invariants
1. **Catalog Integrity**: Only verified Admins (`chalmadinatravelandtours@gmail.com` or UIDs in `/admins/{uid}`) may create, modify, or delete `/packages/{packageId}`, `/flights/{flightId}`, or `/settings/{settingId}`.
2. **PII Isolation**: Customer phone numbers, email addresses, and full booking notes inside `/bookings/{bookingId}` are readable ONLY by the booking creator (`ownerUid == request.auth.uid`), verified Admins, or active Agents. Unauthenticated `list` queries on `/bookings` are strictly denied.
3. **Non-PII Public Tracker**: `/tracker/{referenceCode}` exposes `get` lookup ONLY (never `list`!) and strictly forbids storing `email`, `phone`, or `customerName`, protecting privacy while allowing pilgrims to check PNR and Saudi eVisa stages.
4. **Role Escalation Lock**: Users cannot self-assign `admin` or `agent` roles in `/agents` or `/admins`; only verified Admins may create or modify agent records.
5. **Email Spoofing Guard**: Every email-based admin or agent check mandates `request.auth.token.email_verified == true`.
6. **Strict Size & Key Allowlists**: Every document enforces explicit `hasAll` + `hasOnly` key validation and `.size()` caps to prevent shadow fields and payload abuse.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Guest or non-admin tries to `create` or `update` `/packages/winter-economy-food` to set price to `1` PKR.
2. Unverified-email token spoofing `chalmadinatravelandtours@gmail.com` (`email_verified: false`) attempts admin write on `/settings/smtp`.
3. Signed-in regular user sends a `list` query on `/bookings` without owning `resource.data.ownerUid`.
4. Unauthenticated visitor sends a `list` query on `/tracker` to scrape all PNRs.
5. Unauthenticated visitor attempts `get` on `/settings/smtp` to inspect SMTP configuration.
6. Signed-in customer submits a Shadow Field (`isVerified: true` or `role: "admin"`) on `/bookings/{id}` creation.
7. Signed-in customer tries to update their own booking's `currentStage` directly to `"evisa_approved"` or mutate `pnrCode`.
8. Non-admin tries to write an agent record to `/agents/hacker_at_evil_com` with `role: "admin"`.
9. Malicious payload tries to inject a >128-char invalid document ID (`/bookings/../../admin` or 1.5KB ID string).
10. Attacker writes a 50KB `title` string into `/bookings/{id}` to trigger storage exhaustion.
11. Attacker attempts to attach `email` or `phone` PII fields inside `/tracker/{refCode}`.
12. Regular user deletes a `/bookings/{id}` or `/flights/{id}` record.
