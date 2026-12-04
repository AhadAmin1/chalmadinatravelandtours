# Chal Madina Travel & Tours Pvt. Ltd. (`GL-4678`)

Official web portal for **Chal Madina Travel & Tours Pvt. Ltd.** (Shop No. 3, Naimat Center, FB Area Block 7, Ayesha Manzil, Karachi — Govt. License `GL-4678`, `DTS`, `FBR`, `TAAP`, `IATA`).

Built as a responsive green-and-white full-stack application with Umrah & Hajj booking workflows, a Custom Umrah Package Builder, live flight schedules with interactive cabin seat selection, International Family Tours, a thermal quotation receipt printer, PNR/eVisa verification tracking, Firebase Authentication, and Firestore persistence.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Motion (`motion/react`), Lucide Icons & Material Symbols
- **Backend Server:** Node.js + Express (`server.ts`) serving Vite middleware in dev and static assets + `/api/*` endpoints (AI concierge, Amadeus flight search proxy, SMTP dispatch)
- **Database & Auth:** Firebase Authentication (Email/Password + Google Sign-In) and Cloud Firestore (`firestore.rules`)

---

## Folder Structure

```text
├── index.html                        # Document entry, SEO meta & fonts
├── server.ts                         # Express server (port 3100), API routes & Vite dev bridge
├── firestore.rules                   # Hardened Firestore rules (bookings, wallets, payments, catalog)
├── firebase-blueprint.json           # Firestore collections & schema blueprint
├── .env.example                      # Required server-side environment variables
└── src/
    ├── App.tsx                       # Root router state, Firebase auth & wallet listeners, global modals
    ├── index.css                     # Tailwind CSS v4 tokens, typography scale & responsive layout
    ├── lib/
    │   ├── firebase.ts               # Firebase app, Auth, Google provider & Firestore init
    │   └── utils.ts                  # Classname merge helper
    ├── data/
    │   └── pilgrimageData.ts         # Catalog data, routes, payment channels, FAQs & office info
    ├── services/
    │   └── firestoreService.ts       # Firestore subscriptions, atomic wallet ledger & booking persistence
    ├── utils/
    │   ├── pilgrimageLogic.ts        # Pricing, seat surcharges, filters, payment validation & receipts
    │   └── pilgrimageLogic.test.ts   # Unit tests for pricing, payment validation & form checks
    └── components/
        ├── BrandMark.tsx             # Official SVG emblem & Chal Madina lockup
        ├── Header.tsx                # Responsive top navbar (clean client view + Wallet badge) & mobile drawer
        ├── Footer.tsx                # 4-column footer with Pilgrim Gazette newsletter form & Admin entry
        ├── HomeView.tsx              # Hero, Fastravel search banner, packages, pipeline & receipt studio
        ├── UmrahPackagesView.tsx     # Filterable Umrah catalog & room-sharing comparison table
        ├── CustomPackageBuilderView.tsx # Live Umrah night/hotel/seat/rail customizer + online checkout
        ├── FlightTicketingView.tsx   # Flight search (One-Way, Round-Trip, Multi-City) & seat picker
        ├── InternationalToursView.tsx# Dubai, Thailand, Singapore, Turkey & Baku tour packages
        ├── HajjServicesView.tsx      # Non-shifting VIP & private Hajj pre-registration
        ├── ZiyaratGroupsView.tsx     # Sacred landmarks filter & historical dossiers
        ├── PnrTrackerView.tsx        # Live booking reference + 4-digit PIN milestone tracker
        ├── ClientWalletView.tsx      # Pilgrim Wallet balance, online deposits, ledger & one-click settlement
        ├── OnlinePaymentSelector.tsx # Shared checkout selector (Wallet, Raast/IBAN, JazzCash, EasyPaisa, Card)
        ├── AuthPageView.tsx          # Dedicated Sign In / Register page (Google + Email/Password)
        ├── AdminDashboardView.tsx    # Clean sidebar Admin Studio (bookings, payments & wallet desk, catalog)
        ├── PackageCard.tsx           # Clean tier badge & bulleted amenity package card
        ├── SeatMapSelector.tsx       # Interactive aircraft cabin seat map
        ├── Modals.tsx                # Package detail, Hajj dossier, flight quote & saved quotes modal
        ├── SafeImage.tsx             # Lazy-loaded image wrapper with graceful fallback
        └── ui/                       # Reusable UI primitives (CountUp, Pipeline, ReceiptPrinter, ShaderCard)
```

---

## Logic & Data Flow

1. **Navigation & State (`src/App.tsx`)**: Manages route transitions across all portals (`home`, `umrah-packages`, `custom-builder`, `international-tours`, `flight-ticketing`, `pnr-tracker`, `wallet`, `hajj-services`, `ziyarat-groups`, `admin`, `auth`, `about-us`, `contact`, legal pages) while preserving search selections (`tier`, `departureHub`, `travelers`, `departureDate`) and live Firebase Auth + Pilgrim Wallet state.
2. **Search Banner (`src/components/HomeView.tsx`)**: Segmented Fastravel booking tabs (`Umrah Packages`, `Flights`, `International Tours`, `PNR / eVisa`) route user criteria directly into the target portal.
3. **Authentication (`AuthPageView.tsx` & `Modals.tsx`)**: Uses real Firebase Auth (`signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `sendPasswordResetEmail`, `signInWithPopup`) synced via `onAuthStateChanged`. Top navigation removes public `Admin` clutter; Admin Studio remains accessible via the footer or verified admin account menu.
4. **Online Payments & Client Wallet (`ClientWalletView.tsx`, `OnlinePaymentSelector.tsx`, `firestoreService.ts`)**: Clients view verified PKR wallet balance, pending deposits, total credited/spent, and transaction history under `/wallet`. Checkout flows support instant Pilgrim Wallet settlement (atomic `runTransaction` verified by `firestore.rules` `getAfter()` checks) or Raast/Meezan IBAN, JazzCash, EasyPaisa, and Card TID submissions.
5. **Bookings, PNR Tracking & Admin Studio (`PnrTrackerView.tsx` & `AdminDashboardView.tsx`)**: Booking submissions validate inputs via `pilgrimageLogic.ts`, generate unique reference codes (`CM-*`) and 4-digit phone PINs, write to Firestore, and surface live payment/visa status. Admins review deposits (atomically crediting `wallets/{uid}`), update booking statuses, adjust client wallets, and manage the catalog inside a clean sidebar workspace.
6. **Thermal Quotation Receipt (`ui/receipt-printer.tsx`)**: Computes itemized PKR quotes dynamically for 5-Bed, Quad, Triple, and Twin sharing with selected payment method metadata and drag-to-tear / reprint support.

---

## Setup & Commands

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in optional credentials (`GEMINI_API_KEY`, `SMTP_*`, `AMADEUS_*`).
3. Start development server on port `3100`:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3100`. To run Vite separately, use `npm run dev:ui -- --port 5173`; its `/api` requests proxy to Express on port 3100.
4. Type-check and build for production:
   ```bash
   npm run lint
   npm run build
   ```
5. Run unit tests & Firestore rules lint:
   ```bash
   npx tsx --test src/utils/pilgrimageLogic.test.ts
   npx eslint firestore.rules
   ```

---

## Verified Feature Checklist

- [x] **Responsive Navigation & Logo**: Upgraded `BrandMark` SVG emblem, clean single-line `Header` navbar (no public Admin button, live Pilgrim Wallet badge when signed in), and accessible mobile drawer (`min-h-[44px]` touch targets).
- [x] **Minimalist Fastravel Homepage**: Clean green-and-white hero with background Haram image, `whileInView` search banner & package cards, trust metrics (`CountUp`), interactive `Pipeline`, and `ReceiptPrinter`.
- [x] **Client Wallet & Online Payments**: `/wallet` portal with verified PKR balance, Raast/Meezan Bank IBAN, JazzCash, EasyPaisa, and Visa/Mastercard top-up requests, transaction ledger, one-click booking settlement, and checkout selector across Umrah, Custom Builder, and Flight modals.
- [x] **Clean Admin Studio**: Sidebar workspace with KPI summary, insight cards, booking pipeline updates, deposit approval/rejection (atomic wallet credit), manual wallet adjustments, and live catalog sync.
- [x] **Authentication & PNR Tracking**: Firebase Auth (Google Sign-In + Email/Password + password reset) and reference/PIN booking verification backed by hardened `firestore.rules`.
- [x] **Performance & Clean Code**: Lazy image decoding (`SafeImage`), clean timer cleanup, unit tests passing, and zero TypeScript/build errors.
