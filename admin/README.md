# Madina Travel and Tours — Admin Panel (`/admin`)

Built by **Zyralume Studio**.

## Stack
- React 19 + TypeScript + Vite
- React Router v7 (`createBrowserRouter` with unsaved-changes guard)
- TanStack React Query + `react-hook-form` + Zod
- Tailwind CSS v4 (Light & Dark themes)

## Setup
```bash
cp .env.example .env
npm install
npm run dev    # http://localhost:3001
npm run build  # production bundle in dist/
```

## Security Model
- Short-lived JWT access token stored strictly in React memory (never in `localStorage`/`sessionStorage`).
- Refresh token managed via `httpOnly`, `sameSite` cookies with automatic single-flight silent refresh on `401`.
- CSRF double-submit header (`X-CSRF-Token`) automatically attached on all mutating requests and XHR file uploads.
- Role-based UI and API enforcement (`superadmin` vs `editor`).
