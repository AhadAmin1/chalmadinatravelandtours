# Madina Travel and Tours — Public Website (`/client`)

Built by **Zyralume Studio**.

## Stack
- React 19 + TypeScript + Vite
- React Router v7 + TanStack React Query
- Tailwind CSS v4
- GSAP + ScrollTrigger & Lenis (scroll-driven airplane flight scene)
- `react-hook-form` + Zod + `react-helmet-async`

## Setup
```bash
cp .env.example .env
npm install
npm run dev    # http://localhost:3000
npm run build  # production bundle in dist/
```

## Key Features
- 100% API-driven pages, packages, hotels, gallery, testimonials, FAQs, and theme colors from `/server`.
- Scroll-scrubbed realistic commercial airliner flight path (`FlightStoryBackground`) with 4-stage Dawn → Day → Sunset → Night transition and Masjid al-Nabawi arrival skyline (auto-disabled on mobile/reduced motion).
- English (`LTR`), Arabic (`RTL`), and Urdu (`RTL`) language switching.
- Dynamic Gregorian + Hijri calendar and local Makkah/Madinah prayer times widget.
- Dynamic JSON-LD structured data, OpenGraph meta tags, inquiry/booking validation, and instant WhatsApp deep-linking.
