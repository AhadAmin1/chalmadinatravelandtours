# Chal Madina Travel & Tours

Organized workspace containing the primary full-stack web platform (`server`, `client`, `admin`) and the standalone Firebase portal (`firebase-portal`).

## Folder Structure

```text
chal-madina-travel-&-tours/
├── client/            # Public website (React 19 + Vite, port 3000)
├── admin/             # Admin dashboard (React 19 + Vite, port 3001)
├── server/            # Backend REST API (Node.js + Express + MongoDB, port 5000)
├── firebase-portal/   # Standalone Firebase + Express portal (port 3000)
│   └── docs/          # Admin & security guides
├── package.json       # Root shortcut scripts
└── README.md
```

---

## How to Run the Main Website (`server` + `client` + `admin`)

The main website has three parts that run in separate terminals:

### 1. Backend API (`server/` — Port `5000`)
Requires MongoDB running locally (or `MONGODB_URI` in `server/.env`).

```powershell
cd server
Copy-Item .env.example .env   # First time only — configure MONGODB_URI & secrets
npm run seed                  # First time only — seeds initial CMS/package data
npm run dev
```

Or from the root folder:
```powershell
npm run dev:server
```

### 2. Public Website (`client/` — Port `3000`)
```powershell
cd client
npm run dev
```
Or from the root folder:
```powershell
npm run dev:client
```
Open: `http://localhost:3000`

### 3. Admin Panel (`admin/` — Port `3001`)
```powershell
cd admin
npm run dev
```
Or from the root folder:
```powershell
npm run dev:admin
```
Open: `http://localhost:3001`

---

## How to Run the Standalone Firebase Portal (`firebase-portal/`)

If you want to run the Firebase + Express version instead (shares port `3000`, so stop `client` first):

```powershell
cd firebase-portal
npm install
Copy-Item .env.example .env   # Optional API/SMTP keys
npm run dev
```
Or from the root folder (after installing dependencies inside `firebase-portal/`):
```powershell
npm run dev:firebase
```
Open: `http://localhost:3000`

---

## Useful Root Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev:server` | Start Express + MongoDB API (`:5000`) |
| `npm run dev:client` | Start Public Website (`:3000`) |
| `npm run dev:admin` | Start Admin Panel (`:3001`) |
| `npm run dev:firebase` | Start Standalone Firebase Portal (`:3000`) |
| `npm run lint:client` | Type-check `client` |
| `npm run lint:admin` | Type-check `admin` |
| `npm run build:client` | Production build for `client` |
| `npm run build:admin` | Production build for `admin` |
| `npm run test:server` | Run backend Jest tests |
