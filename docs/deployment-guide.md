# ServiceDesk — Deployment Guide

## 1. Environment Variables
Configure `.env` (or your hosting provider's environment settings) based on `.env.example`:
- `NODE_ENV=production`
- `PORT=3000` (Render sets this automatically)
- `APP_TIMEZONE=Asia/Kolkata`
- `SESSION_SECRET=<long-random-secret>`
- `COOKIE_SECURE=true` (when served over HTTPS)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=true`

## 2. Database Setup & Migrations
```powershell
npx sequelize-cli db:create
npm run db:migrate
npm run db:seed
```

## 3. Local Development
```powershell
npm install
npm run dev
```

## 4. Docker Deployment
```powershell
docker compose up --build
docker compose exec app npx sequelize-cli db:migrate
docker compose exec app npx sequelize-cli db:seed:all
```

## 5. Render Deployment
- Connect the GitHub repository to a **Render Web Service**.
- **Runtime:** `Docker` (uses `Dockerfile`) or `Node` (`npm install` / `npm start`).
- Set `NODE_ENV=production` and `COOKIE_SECURE=true` in Render Environment Variables.
- `app.js` enables `trust proxy` for HTTPS cookies and starts `node-cron` automatically for SLA monitoring.
