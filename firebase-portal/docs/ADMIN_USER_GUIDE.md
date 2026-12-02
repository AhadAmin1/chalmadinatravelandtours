# Madina Travel and Tours — Admin User Guide

Built by **Zyralume Studio**

---

## 1. Folder Structure

- `/server` — Node.js 20 + Express + MongoDB backend API (`/api/*`)
- `/client` — Public agency website (port `3000`)
- `/admin` — Admin & Editorial panel (port `3001`)

---

## 2. Quick Setup & Run Instructions

### Backend (`/server`)
1. Copy `/server/.env.example` to `/server/.env` and configure `MONGODB_URI`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and optional SMTP/Cloudinary variables.
2. Seed initial CMS pages, packages, hotels, FAQs, testimonials, and superadmin account:
   ```bash
   cd server
   npm install
   npm run seed
   npm run dev
   ```

### Public Website (`/client`)
1. Copy `/client/.env.example` to `/client/.env` (`VITE_API_URL=http://localhost:5000`, `VITE_SITE_URL=http://localhost:3000`).
2. Start the public site:
   ```bash
   cd client
   npm install
   npm run dev
   ```

### Admin Panel (`/admin`)
1. Copy `/admin/.env.example` to `/admin/.env` (`VITE_API_URL=http://localhost:5000`, `VITE_PUBLIC_SITE_URL=http://localhost:3000`).
2. Start the admin panel:
   ```bash
   cd admin
   npm install
   npm run dev
   ```
3. Sign in at `http://localhost:3001/login` using your seeded `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`.

---

## 3. Short Admin User Guide

### A. How to Edit Pages (`Pages Editor`)
1. Open **Pages Editor** in the left sidebar and select a page (`Home`, `About Us`, `Contact`, `Umrah`, `Hajj`, `Ziyarat`, `Flights`, `Visa`).
2. Edit the **Hero Banner** (headline, subtitle, CTA buttons, backdrop poster image), **Stats**, **Narrative / Mission / Vision**, **Leadership Team**, **Content Sections**, and **SEO Metadata**.
3. On **Home**, you can also upload an optional muted looping **Hero Background Video** (`MP4`/`WebM` under `3 MB`) and customize the **Scroll Flight Story HUD** route (`KHI` -> `MED`).
4. Choose **Published** or **Draft**, click **Live Preview** to inspect on the public site, or click **Save Page**.
5. Use **Reset to Default** (per section or whole page) to safely restore the seeded agency template at any time.

### B. How to Upload & Manage Images (`ImageUploader` & `Media Library`)
1. Everywhere an image field appears (Pages, Packages, Hotels, Services, Gallery, Testimonials, Site Settings), drag and drop a file (`JPG`, `PNG`, `WebP`, or `AVIF` up to `5 MB`) or click **Click to upload**.
2. Files are automatically validated and optimized into WebP format on the server while displaying live upload progress.
3. Click **Choose from Library** on any field to reuse an already uploaded asset without uploading duplicates.
4. Open **Media Library** to search by folder or filename, update **Alt text** for accessibility/SEO, copy asset URLs, or remove unused files (the system warns you if an asset is still linked on any page or package).

### C. How to Handle Inquiries & Bookings (`Inquiries`)
1. Open **Inquiries** to filter incoming inquiries and package bookings by status (`New`, `Contacted`, `Confirmed`, `Closed`), type, date range, or search keyword.
2. Click any row to open the detail drawer with pilgrim contact info, traveler count, preferred departure date, and requested package.
3. Update the status dropdown as your team progresses the booking, add **Internal Staff Notes** to track phone calls/documents, or click **Chat on WhatsApp** to open a pre-filled WhatsApp reply immediately.
4. Click **Export CSV** to download filtered inquiries for accounting or offline operations.
