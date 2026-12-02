# Deployment Guide — Madina Travel and Tours Backend (Zyralume Studio)

## 1. Pre-Deployment Environment Checklist

Configure these required variables in your hosting provider's Secrets / Environment panel (never commit `.env`):

- `NODE_ENV=production`
- `PORT=5000`
- `MONGODB_URI=` (MongoDB Atlas SRV string or managed MongoDB)
- `JWT_ACCESS_SECRET=` (minimum 32-byte random hex string)
- `JWT_REFRESH_SECRET=` (distinct 32-byte random hex string)
- `COOKIE_SAME_SITE=none` (if frontend and API are on different domains over HTTPS) or `lax` (same root domain)
- `CORS_ORIGINS=https://madinatraveltours.com,https://admin.madinatraveltours.com`
- `STORAGE=cloudinary` (recommended for stateless cloud containers) + `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `ADMIN_NOTIFICATION_EMAIL`
- `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` (only needed on first seed)

---

## 2. Option A: Render

1. Create a **New Web Service** connected to this repository with **Root Directory** set to `server`.
2. **Runtime**: Node 20 (or Docker using `server/Dockerfile`).
3. **Build Command**: `npm install`
4. **Start Command**: `npm start`
5. **Health Check Path**: `/api/health`
6. After first deploy, open the Render Shell and run once:
   ```bash
   npm run seed
   ```

---

## 3. Option B: Railway

1. Create a new project in Railway and add a **MongoDB** plugin (and optional **Redis** plugin).
2. Add a service from your repo with root directory `/server`.
3. Map `MONGODB_URI` to `${{MongoDB.MONGO_URL}}` and optionally `CACHE_DRIVER=redis` + `REDIS_URL=${{Redis.REDIS_URL}}`.
4. Set `STORAGE=cloudinary` so uploaded images persist across deploys.
5. Run the initial seed via Railway CLI:
   ```bash
   railway run npm run seed
   ```

---

## 4. Option C: Ubuntu VPS (Docker Compose or PM2 + Nginx)

### With Docker Compose
```bash
cd server
cp .env.example .env
# Edit .env with strong secrets
docker compose up -d --build
docker compose exec server npm run seed
```

### With PM2 + Nginx
```bash
cd server
npm install --omit=dev
cp .env.example .env
# Edit .env
npm run seed
pm2 start ecosystem.config.cjs --env production
pm2 save
```
Copy `nginx.conf.example` to `/etc/nginx/sites-available/madina-travel`, link to `sites-enabled`, issue an SSL certificate via Certbot, and reload Nginx.

### Automated Daily DB Backup (Cron)
Add to `crontab -e`:
```cron
0 2 * * * cd /var/www/madina-travel/server && /usr/bin/node src/scripts/backup.js >> /var/log/madina-backup.log 2>&1
```
