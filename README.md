# COPC Monitoring System

Web system for tracking a program's compliance evidence for the CHED Certificate of Program Compliance (COPC). Built for CCC 181 (MSU Naawan) by Andam, Estopo and Emperio.

- **Frontend:** HTML, CSS and React 18 (Vite, react-router). Hand-written responsive CSS (phone, tablet, desktop).
- **Backend:** Node.js and Express (`server/`), optional.
- **Roles:** Faculty Member, Program Head, COPC Coordinator (SRS v0.3).

The app runs in two modes that share one set of business rules (`shared/store.js`):

| Mode | When | Where data lives |
|---|---|---|
| **Demo mode** (default) | `VITE_API_URL` is not set. This is what Vercel and Docker serve. | Sample data saved in the browser (localStorage) |
| **API mode** | `VITE_API_URL` points to the Express server | `server/data/db.json` on the server |

## Demo accounts

All use the password `password123` (sample data only).

| Role | Email |
|---|---|
| COPC Coordinator | f.flor@msunaawan.edu.ph |
| Program Head (BSIT) | c.estopo@msunaawan.edu.ph |
| Faculty Member | j.emperio@msunaawan.edu.ph |
| Faculty Member | k.andam@msunaawan.edu.ph |

Check `shared/seed.js` for the exact addresses. Use "Reset sample data" in Setup to start over.

## Run locally

Requires Node.js 22.

```bash
npm install
npm run dev          # demo mode, http://localhost:5173
```

API mode (Express backend plus frontend):

```bash
npm install
npm install --prefix server
npm run dev:all      # API on http://localhost:4000, frontend on http://localhost:5173
```

Other commands: `npm test` (28 business-rule tests), `npm run build`, `npm run preview`.

## Run with Docker

1. Install Docker Desktop and make sure it is running.
2. In the project folder, run:

```bash
docker compose up --build -d
```

3. Open http://localhost:8080
4. To stop it:

```bash
docker compose down
```

The image is built in two stages (Node builds the app, nginx serves it). `nginx.conf` sends unknown paths to `index.html` so page refreshes work.

## Deployment

**Live link:** _add the Vercel production URL here before the deadline_

How it is deployed:

1. Push the project to GitHub (`main` branch).
2. In Vercel, choose **Add New, Project**, import the repository. Framework preset: Vite. Build command `npm run build`, output directory `dist`. Add no environment variables, so the site runs in demo mode.
3. `vercel.json` rewrites all paths to `index.html` so React routes work on refresh.
4. Every push to `main` runs `.github/workflows/ci.yml` (install, test, build) and Vercel redeploys.

Checks before submitting: open the live URL in a private window, log in with a demo account, refresh a deep link such as `/review`, and confirm no request goes to `localhost`.

Rollback: in the Vercel dashboard open **Deployments**, pick the last good one and choose **Promote to Production**. Or `git revert` the bad commit and push.

No secrets are stored in this repository. `.env` files are ignored by git; `.env.example` shows the only setting (`VITE_API_URL`).

## Project structure

```
shared/   business rules, sample data, tests (used by browser and server)
server/   Express API
src/      React app (pages, components, api client, styles.css)
```

## SRS traceability

| Requirement | Where |
|---|---|
| FR-AUTH-001/002 login, role scoping, idle timeout | `src/auth.jsx`, `shared/store.js` |
| FR-DOC-001..007 upload rules, duplicate warning, versions | `RequestPage`, `shared/store.js` |
| FR-STAT-001..004 three statuses, transitions, history | `ReviewPanel`, `shared/store.js` |
| FR-ASM-002 Satisfied only after evidence accepted | `shared/store.js` |
| FR-REM-001/002 remarks and correction instruction | `ReviewPanel`, `InstructionModal` |
| FR-REQ-004 import | `Setup` |
| Dashboards, reports, CSV and PDF export | `CoordinatorDashboard`, `HeadDashboard`, `Reports` |

## Known limitations

- Uploaded originals are not stored; only metadata, a thumbnail and a picture fingerprint are kept.
- Format templates and samples are placeholders.
- Demo passwords are sample values.
- Vercel hosts the frontend in demo mode only; the Express API must be hosted separately if wanted.
