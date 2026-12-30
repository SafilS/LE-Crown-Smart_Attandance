# Deploying Smart Attendance to Vercel (Local Backend + DB)

Both PWAs (`employee-app` and `admin-app`) are hosted on **Vercel** from one GitHub repository, while your **Express API (:8080)** and **MySQL 8 database** run on your local machine behind a public HTTPS tunnel (`localhost.run` via built-in Windows SSH, or `cloudflared`).

## 1. Push to GitHub

Create an empty repository on GitHub (e.g. `smart-attendance-web`), then run:

```powershell
Set-Location "C:\Users\moham\Documents\Projects\smart_attendance_web"
git remote add origin https://github.com/<YOUR-USERNAME>/<YOUR-REPO>.git
git push -u origin main
```

> Never commit `server/.env` or `server/uploads/` — both are already listed in `.gitignore`.

## 2. Create Two Vercel Projects

Import the **same GitHub repo** twice on [vercel.com/new](https://vercel.com/new):

### Project 1 — Employee PWA
| Setting | Value |
|---|---|
| **Root Directory** | `employee-app` |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Environment Variable** | `VITE_API_URL` = `https://<your-tunnel-url>` (no trailing slash) |

### Project 2 — Admin PWA
| Setting | Value |
|---|---|
| **Root Directory** | `admin-app` |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Environment Variable** | `VITE_API_URL` = `https://<your-tunnel-url>` (no trailing slash) |

> Keep Vercel's **"Include source files outside of the Root Directory in the Build Step"** enabled (default: ON) because both apps import `@shared` and `@shared-ui` from `../shared`.

## 3. Running Your Local Backend & Tunnel

Whenever you restart your PC, run:

```powershell
Set-Location "C:\Users\moham\Documents\Projects\smart_attendance_web"
.\start-local-backend.ps1
```

This starts MySQL, the Express API (`:8080`), and a `localhost.run` HTTPS tunnel (`https://<slug>.app.lhr.life`). To use Cloudflare Quick Tunnel instead:

```powershell
.\start-local-backend.ps1 -Tunnel cloudflared
```

Because free tunnel URLs rotate periodically when restarted, you have two ways to update the apps:

1. **Standard (recommended for team):** Update `VITE_API_URL` in both Vercel projects and redeploy.
2. **Instant (no redeploy needed on a device):** Open the Vercel URL once with `?api=https://<new-tunnel-url>` — it saves the backend URL in that browser's local storage. Use `?api=reset` to clear it back to `VITE_API_URL`.

## 4. Local Backend Notes

- `server/.env` sets `CORS_ORIGINS=https://*.vercel.app` so any Vercel production or preview URL can call your API and load signed `/files/...` photos.
- `PUBLIC_URL` stays empty so photo links automatically use the incoming `https://<tunnel-url>` host when accessed from Vercel, and `http://127.0.0.1:8080` when accessed locally.
- When you later use a custom domain on Vercel, add it to `CORS_ORIGINS` (comma-separated) in `server/.env`.
