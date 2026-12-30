# Smart Attendance (Vue 3 PWAs + Node.js / Express + MySQL 8)

Standalone web-app migration of Smart Attendance using **Vue 3**, **Vite 8**, **Pinia**, **Tailwind CSS v4**, and **installable PWAs**, backed by **Node.js / Express 5** and **MySQL 8**.

| Folder | Purpose | Local URL |
|---|---|---|
| `employee-app/` | Installable mobile-first **Employee PWA** (live selfie + GPS + geofence + exact **MobileFaceNet TFLite** via LiteRT.js WASM + MediaPipe FaceDetector) | `http://localhost:5173` |
| `admin-app/` | Installable **Admin Web App** (site-wise dashboard, review queue, employees with single daily-wage input, Leaflet sites map, shifts, reports + Excel/CSV/PDF export) | `http://localhost:5174` |
| `server/` | **Express 5 + MySQL 8** REST API, JWT auth, face match, geofence check, signed photo links | `http://localhost:8080` |
| `shared/` | Pure JS domain package (dates, Haversine geo, face math, attendance/OT rules, daily-wage calculator, report builder & site summaries) | — |

## Wage Rules
Admin enters only **Daily wage (₹)** per employee. Both apps automatically derive:
- **Half-day rate** = `dailyWage / 2`
- **Per-hour / overtime rate** = `dailyWage / 8`

## Local Setup & Commands

```powershell
# 1. Start the API server (requires MySQL 8 running on 127.0.0.1:3306)
cd server
npm install
npm run migrate
npm run dev

# 2. Build & run Employee PWA (port 5173)
cd ..\employee-app
npm install
npm run build
npm run preview   # or: npm run dev

# 3. Build & run Admin Web App (port 5174)
cd ..\admin-app
npm install
npm run build
npm run preview   # or: npm run dev
```

## Testing the Employee PWA on a USB-Connected Android Phone
Forward both ports over USB so `http://localhost:5173` works securely (Camera, GPS, and **"Install app"** work on `localhost` even over HTTP):

```powershell
adb reverse tcp:5173 tcp:5173
adb reverse tcp:8080 tcp:8080
```

Then open **`http://localhost:5173`** in Chrome on the phone and tap **Install** (or Chrome menu **⋮ → Add to Home screen / Install app**).

## Tests
```powershell
npm run test:shared   # node:test unit tests for geo, faceMath, attendance/OT, wages, reports
npm run test:server   # server unit tests (set TEST_DB_* to run full E2E API tests)
```

## Browser / PWA Limitations & Production Notes
- **HTTPS is required in production**: Mobile browsers block Camera (`getUserMedia`), GPS (`geolocation`), Service Workers, and the **Install app** prompt on non-HTTPS origins (except `localhost` / `127.0.0.1`).
- **Reverse proxy in production**: Serve `employee-app/dist/` and `admin-app/dist/` behind nginx (or your host) and proxy `/api` and `/files` to the Express server (`server/`). Leave `PUBLIC_URL=` empty in `server/.env` to generate same-origin photo links, or set it to your public HTTPS origin.
- **No mock-GPS flag in browsers**: Unlike native Android (`isMock`), browsers cannot detect fake-GPS apps. Geofence radius, GPS accuracy flagging, live selfie, and admin review queue remain active.
- **Device binding**: Stored in browser `localStorage` (`sa_device_id`). Clearing browser site data or switching browsers requires an admin **Reset device**.
- **On-device face model**: `employee-app/public/models/mobilefacenet.tflite` (exact same model used by Flutter) runs via `@litertjs/core` WASM (`threads: false` so no COOP/COEP headers are needed). The first face check downloads and caches the `.tflite` and `.wasm` files inside the `ml-assets` CacheStorage bucket.
