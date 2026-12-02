# Madina Travel and Tours — Backend (`/server`)

**Built by Zyralume Studio**  
Stack: **Node.js 20 + Express + MongoDB (Mongoose) + JWT + Zod + Sharp + Cloudinary/Local Storage + Nodemailer**

---

## Setup & Run Steps

```bash
cd server
npm install
cp .env.example .env
# Edit .env and set MONGODB_URI, JWT secrets, CORS_ORIGINS, SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD
npm run seed
npm run dev
```

### Scripts
- `npm start` — Run production server (`node src/server.js`)
- `npm run dev` — Run development server with `nodemon`
- `npm run seed` — Seed default pages, 6 packages, hotels, services, gallery, testimonials, FAQs & SuperAdmin (`--reset` overwrites CMS content)
- `npm run backup` — Export all MongoDB collections to `/server/backups` JSON (cron-ready with retention pruning)
- `npm test` — Run Jest + Supertest suite against isolated in-memory MongoDB

---

## Complete Route Table

### System & SEO
| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check, DB/Cache/Storage status, live Gregorian & Umm al-Qura Hijri date |
| `GET` | `/sitemap.xml` | Public | Dynamic XML sitemap from published pages & packages |
| `GET` | `/robots.txt` | Public | Dynamic `robots.txt` |

### Auth (`/api/auth`)
| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/csrf-token` | Public | Issues `XSRF-TOKEN` cookie & token |
| `POST` | `/api/auth/login` | Public (5/15m) | Email/password login (`bcrypt` 12 rounds, 5-strike 15m lock, `httpOnly` JWT cookies) |
| `POST` | `/api/auth/refresh` | Cookie + CSRF | Rotates access & refresh tokens |
| `POST` | `/api/auth/logout` | Auth | Revokes token version & clears cookies |
| `GET` | `/api/auth/me` | Auth | Returns current authenticated user |
| `POST` | `/api/auth/change-password` | Auth | Changes password & rotates session |
| `POST` | `/api/auth/forgot-password` | Public (5/15m) | Sends 15-minute password reset link via Nodemailer |
| `POST` | `/api/auth/reset-password` | Public | Completes password reset from token |

### Public Cached Content (`/api/public`)
| Method | Route | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/public/settings` | Public (Cached) | Site settings, theme, navbar/footer links & `TravelAgency` JSON-LD |
| `GET` | `/api/public/pages/:key` | Public (Cached) | Published page content, visible sections & SEO metadata |
| `GET` | `/api/public/seo/:key` | Public (Cached) | Per-page SEO metadata & JSON-LD |
| `GET` | `/api/public/packages` | Public (Cached) | Published packages (`category`, `featured`, `search`, `page`, `limit`, `sort`, `hidePast`) |
| `GET` | `/api/public/packages/:slug` | Public (Cached) | Published package detail, auto-closed past departures & `Product` JSON-LD |
| `GET` | `/api/public/hotels` | Public (Cached) | Published hotels (`city`, `featured`, `search`) |
| `GET` | `/api/public/services` | Public (Cached) | Published services |
| `GET` | `/api/public/gallery` | Public (Cached) | Published gallery items (`category`, `featured`) |
| `GET` | `/api/public/testimonials` | Public (Cached) | Published testimonials |
| `GET` | `/api/public/faqs` | Public (Cached) | Published FAQs (`category`, `search`) |
| `GET` | `/api/public/sitemap-data` | Public (Cached) | Published slugs/keys & Schema.org object |
| `POST` | `/api/public/inquiries` | Public (5/hr) | Validates contact/booking inquiry (honeypot + Zod + sanitize), emails admin & pilgrim, returns WhatsApp link |

### Admin Studio (`/api/admin`)
| Method | Route | Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/dashboard` | Superadmin / Editor | Counts, 30-day inquiry chart, recent inquiries & activity, Hijri date |
| `GET` | `/api/admin/activity-logs` | Superadmin | Filterable activity log history (`action`, `entity`, `userId`, `dateFrom`, `dateTo`, `search`) |
| `GET` | `/api/admin/activity-logs/export` | Superadmin | Export activity logs (`format=csv\|json`) |
| `GET/POST/PATCH/DELETE` | `/api/admin/users` | Superadmin | Manage superadmin/editor accounts |
| `GET` | `/api/admin/settings` | Superadmin / Editor | Read global site settings |
| `PUT/PATCH` | `/api/admin/settings` | Superadmin | Update logo, brand, contacts, theme colors, links, SEO & invalidate cache |
| `GET/PUT` | `/api/admin/pages/:key` | Superadmin / Editor | Manage pages cleanly |
| `PATCH` | `/api/admin/pages/:key/sections/:sectionKey` | Superadmin / Editor | Section-wise update (`hero`, `stats`, `aboutText`, `mission`, `team`, `seo`, or custom `sectionKey`) |
| `POST` | `/api/admin/pages/:key/reset` | Superadmin / Editor | Reset full page or single section to default seed |
| `GET/POST/PUT/PATCH` | `/api/admin/{packages,hotels,services,gallery,testimonials,faqs}` | Superadmin / Editor | Pagination, search, sort, filter, create, update, `PATCH /reorder`, `POST /:id/duplicate`, `PATCH /:id/status` |
| `DELETE / POST /bulk-delete` | `/api/admin/{packages,hotels,services,gallery,testimonials,faqs}` | Superadmin | Single delete & bulk delete |
| `GET/POST/PATCH` | `/api/admin/media` | Superadmin / Editor | Multi-file WebP upload + thumbnail (`sharp`, magic-byte check, max 5MB), search, update alt |
| `DELETE` | `/api/admin/media/:id` | Superadmin | Blocks with `409` showing references if in use; supports `?force=true` |
| `GET/PATCH/POST` | `/api/admin/inquiries` | Superadmin / Editor | Filters (`status`, `type`, `packageId`, `dateFrom`, `dateTo`), search, detail, status update, internal notes, CSV export |
| `DELETE` | `/api/admin/inquiries/:id` | Superadmin | Delete inquiry |
