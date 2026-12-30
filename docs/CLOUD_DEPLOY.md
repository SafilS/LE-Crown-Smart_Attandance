# 100% Free Cloud Deployment Guide

Your Smart Attendance apps run fully in the cloud with **no PC needed** and **permanent HTTPS URLs**:

- **Frontends (already deployed):** Vercel (`employee-app` and `admin-app`)
- **Backend API:** [Render](https://render.com) Free Web Service (`rootDir: server`)
- **Database:** [TiDB Cloud Starter](https://tidbcloud.com) *(or [Aiven Free MySQL](https://aiven.io/mysql))* — MySQL 8 compatible, free tier
- **Photo Storage:** [Cloudinary](https://cloudinary.com) — permanent HTTPS image storage, free tier (25 GB/mo)

---

## Step 1 — Create Free Cloud MySQL (TiDB Cloud Starter)

1. Sign up free at [tidbcloud.com](https://tidbcloud.com) (no credit card).
2. Click **Create Cluster → Serverless (Starter)** → pick a nearby region (e.g., Mumbai / Singapore).
3. Once created, click **Connect**:
   - Generate a password and copy it.
   - Select **Database:** `smart_attendance` (create it in the SQL editor with `CREATE DATABASE smart_attendance;` if it doesn't exist yet).
   - Copy the **Connection String** (`mysql://<user>:<pass>@<host>:4000/smart_attendance?ssl-mode=REQUIRED`).
   - Save this as `DATABASE_URL`.

*(Aiven Free MySQL works the exact same way — just copy its Service URI into `DATABASE_URL`.)*

---

## Step 2 — Create Free Photo Storage (Cloudinary)

1. Sign up free at [cloudinary.com](https://cloudinary.com) (no credit card).
2. From the **Dashboard**, copy these 3 values:
   - `CLOUDINARY_CLOUD_NAME`
   - `CLOUDINARY_API_KEY`
   - `CLOUDINARY_API_SECRET`

*(If you leave these blank, the server falls back to local disk storage under `server/uploads/` — fine for local dev, not recommended on Render because Render's free disk resets on restarts.)*

---

## Step 3 — Deploy Backend API on Render

1. Push the latest commit on `main` to GitHub:
   ```powershell
   Set-Location "C:\Users\moham\Documents\Projects\smart_attendance_web"
   git push origin main
   ```
2. Open [dashboard.render.com](https://dashboard.render.com) → **New → Web Service** (or **New → Blueprint** to auto-read `render.yaml`).
3. Connect your GitHub repository and verify:
   - **Root Directory:** `server`
   - **Runtime:** `Node`
   - **Build Command:** `npm ci`
   - **Start Command:** `npm start` *(automatically runs migrations + bootstraps your admin account before listening)*
   - **Plan:** `Free`
   - **Health Check Path:** `/api/health`
4. Set these **Environment Variables**:
   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Your TiDB/Aiven MySQL connection URL |
   | `DB_SSL` | `true` |
   | `DB_SSL_REJECT_UNAUTHORIZED` | `false` *(or `true` if you set `DB_SSL_CA`)* |
   | `JWT_SECRET` | Random 32+ character secret (Render can auto-generate) |
   | `CORS_ORIGINS` | `https://*.vercel.app` |
   | `APP_TIMEZONE` | `Asia/Kolkata` |
   | `CLOUDINARY_CLOUD_NAME` | From Step 2 |
   | `CLOUDINARY_API_KEY` | From Step 2 |
   | `CLOUDINARY_API_SECRET` | From Step 2 |
   | `ADMIN_NAME` | `Admin` |
   | `ADMIN_EMAIL` | Your login email (e.g. `admin@lecrown.com`) |
   | `ADMIN_PASSWORD` | Strong password (8+ characters) |
5. Click **Create Web Service** and wait ~1–2 minutes until it shows **Live**.
6. Copy your permanent Render URL (e.g. `https://smart-attendance-api.onrender.com`) and verify `https://smart-attendance-api.onrender.com/api/health` returns `{"ok":true}`.

---

## Step 4 — Point Vercel Apps to Render

In **both** Vercel projects (`le-crown-smart-attandance-emp` and `le-crown-smart-attandance`):

1. Open **Settings → Environment Variables**.
2. Edit `VITE_API_URL` to your permanent Render URL (no trailing slash), e.g.:
   `https://smart-attendance-api.onrender.com`
3. Go to **Deployments → `⋮` → Redeploy**.
4. If you previously opened a `?api=...` override link in your browser, open once with `?api=reset` so it uses `VITE_API_URL`:
   - `https://le-crown-smart-attandance-emp.vercel.app/login?api=reset`
   - `https://le-crown-smart-attandance.vercel.app/login?api=reset`

> **Free-tier tip:** Render Free spins down after 15 minutes of inactivity, so the very first request after a quiet period can take ~30 seconds to wake up. You can keep it warm for free with a 10-minute ping to `/api/health` from [cron-job.org](https://cron-job.org) or [uptimerobot.com](https://uptimerobot.com).
