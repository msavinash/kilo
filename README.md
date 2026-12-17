# KILO

**Precision local-first personal strength & biomechanics ledger — built for zero-hosting mobile performance, 171 1:1 anatomical motion demos with joint biomechanics, zero-server Google Drive AI Sync (Gemini, Claude, ChatGPT), and an optional self-hosted Universal MCP server.**

> **Live Zero-Hosting Mobile PWA:** **[https://msavinash.github.io/kilo/](https://msavinash.github.io/kilo/)** — open on your phone and tap **Add to Home Screen** (runs 100% offline, $0 hosting).

> **100% personal strength ledger. $0 hosting.** Zero social feeds, zero followers, zero public sharing, zero paywalls, and **zero backend server required** — fork the repo, enable GitHub Pages, and install KILO straight to your phone in 60 seconds.

---

## Highlights

- **Zero-Hosting, 100% Local-First Mobile PWA (`390×844` phone-first)**
  - Runs completely offline on your phone with on-device storage (`localStorage`), pre-seeded with **171 calibrated strength & conditioning exercises** and starter Push / Pull / Legs routines — **no server, no cloud database, no subscription**
  - Industrial **Warm Obsidian & Anodized Burnt Copper-Orange** (`#0B0C0F` / `#13151A` / `#C2410C`) plus Brushed Light Mode toggle, installable as a home-screen PWA on iOS & Android with safe-area support, 120fps stack transitions, and interactive edge-swipe back navigation
  - **1:1 Anatomical Motion Videos & Joint Biomechanics**: every built-in movement includes a dedicated loopable vector video (`0.5×` slow-motion + phase scrubbing across Eccentric, Stretch/Peak, and Concentric), joint articulations, agonist/synergist/stabilizer roles, common faults, and anterior/posterior anatomical muscle maps
  - **Active Session Logger**: live duration timer, volume & set counters, tappable `PREVIOUS` quick-fill (`80kg × 8`), Warmup (`W`) / Normal / Failure (`F`) / Drop Set (`D`) badges, optional RPE (`6–10`), supersets with color-coded bars, auto-starting floating Rest Timer (`-15s` / `+15s` / `Skip` + audio chime), live PR detection (Heaviest Weight, Estimated 1RM via Epley formula, Best Set Volume), minimized active session banner, and automatic crash recovery
  - **Routines, Folders, History & Charts**: collapsible routine folders, in-place routine updates, full workout history, and responsive SVG progression charts
  - **Workout CSV & JSON Portability**: guided 3-step CSV importer (`weight_kg` or `weight_lbs`) with duplicate protection and smart routine generation, plus 1-tap CSV and full JSON backups
- **Built-In Interactive Step-by-Step Spotlight Tutorial**
  - Launch anytime from the header **Tutorial** button or **Settings → Start Interactive Tutorial** (plus a dismissible first-visit welcome card)
  - Highlights exact controls with a calibrated orange spotlight ring, waits for real actions (`+ Start Empty Workout`, adding an exercise, completing a set `✓`), walks through History/Charts and AI Sync, and always keeps an **Exit (`✕`)** button visible
- **Zero-Server AI Integration (Google Drive → Gemini, Claude, ChatGPT)**
  - Auto-syncs your workouts, sets, routines, and PRs directly from the browser into your own **Google Drive / Google Sheet** (`KILO — Workouts` with `Workouts`, `Sets`, `Routines`, and `PRs` tabs) using client-side Google Identity Services — **$0 hosting and no MCP server required**
  - Ask **Google Gemini** directly: *`"@Google Drive analyze my KILO — Workouts sheet — what's my Bench Press 1RM trend and what should I lift today?"`*
  - Includes a **1-Tap "Copy AI Summary"** button (clean Markdown report of recent sessions, routines, and PRs) that works instantly with Gemini, Claude, ChatGPT, or any AI chat
- **Optional Self-Hosted Universal MCP Server (`server/`)**
  - Want full **two-way** AI tool calling (letting Gemini, Claude, ChatGPT, Cursor, or VS Code log workouts and update routines directly)? Self-host the included Express + SQLite backend with Streamable HTTP MCP (`/mcp`), OAuth 2.1 + PKCE + Dynamic Client Registration, and Personal API Keys (`kilo_...`).

---

## Quick Start: Free Zero-Hosting Mobile App (60 Seconds)

Anyone can run a private, live, zero-cost mobile PWA on **GitHub Pages**:

1. **Fork** [msavinash/kilo](https://github.com/msavinash/kilo) on GitHub.
2. Either deploy `client/dist` to a `gh-pages` branch, or copy `docs/deploy-pages.yml` to `.github/workflows/deploy-pages.yml` and set **Settings → Pages → Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow under **Actions**).
   - *(Optional)* Add a `VITE_GOOGLE_CLIENT_ID` repository variable under **Settings → Secrets and variables → Actions → Variables** if you want Google Drive Auto-Sync pre-filled for your deployment (you can also paste your Client ID directly in the app's Settings tab).
4. Open your `https://<your-username>.github.io/kilo/` URL on your phone and tap **Add to Home Screen** (iOS Safari / Android Chrome).

Everything runs 100% locally on your device — even in airplane mode on the gym floor.

### Run the Zero-Server App Locally

```bash
git clone https://github.com/msavinash/kilo.git
cd kilo
npm --prefix client install
npm --prefix client run dev
```

Open **http://localhost:5173** — no backend server needed.

---

## AI Integration: Zero-Server vs. Self-Hosted MCP

| Mode | Hosting Cost | Setup Time | Capabilities |
| --- | --- | --- | --- |
| **Option A: Zero-Server Google Drive Sync (Recommended)** | **$0** (GitHub Pages / static) | ~2 minutes | Browser auto-syncs `KILO — Workouts` Google Sheet (`Workouts`, `Sets`, `Routines`, `PRs`) so **Gemini**, **Claude**, and **ChatGPT** can read & coach from your training data — plus **1-Tap Copy AI Summary** |
| **Option B: Self-Hosted Universal MCP (`server/`)** | VPS / Tunnel / Cloud Run | ~10 minutes | Full **two-way** Streamable HTTP MCP (`/mcp`) with 14 tools (log workouts, update routines in place, query PRs/stats) via **OAuth 2.1** (Gemini, Claude.ai, ChatGPT) and **Personal API Keys (`kilo_...`)** (Cursor, Claude Code, VS Code, Windsurf) |

Read the complete comparison and setup walkthrough in **[docs/mcp-setup.md](docs/mcp-setup.md)**.

---

## Optional: Self-Hosted Backend & Universal MCP Server

If you want SQLite server storage and two-way MCP tool calling, run the full stack with Docker Compose or Node.js 22+:

### Docker Compose

```bash
cp .env.example .env
# Optional: set PUBLIC_BASE_URL (for cloud OAuth) and KILO_PIN
docker compose up -d --build
```

Open **http://localhost:3001**. Your SQLite database is persisted in the `kilo_data` Docker volume at `/data/kilo.db`. Point the mobile PWA to your server via **Settings → Advanced / Self-Hosted MCP → Custom MCP Server URL** if needed.

### Local Full-Stack Development & Tests

```bash
npm install
npm --prefix server install
npm --prefix client install

# Run Express API/MCP server (port 3001) + Vite PWA dev server concurrently
npm run dev

# Run backend REST API, PR calculation, CSV portability, OAuth 2.1, API key, and MCP tests
npm test

# Build both client/ and server/ for production
npm run build

# Start production server (serves PWA + /api + /mcp + /oauth on PORT=3001)
npm start
```

### Server Environment Variables (Optional Self-Hosted Mode)

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | HTTP server port |
| `DATABASE_PATH` | `./data/kilo.db` | SQLite database file path (`/data/kilo.db` in Docker) |
| `PUBLIC_BASE_URL` | `http://localhost:3001` | Public origin used in OAuth 2.1 metadata & `WWW-Authenticate` headers (set to `https://<your-domain>` for cloud AI apps) |
| `KILO_PIN` | *(empty)* | PIN required on `/oauth/authorize` to approve new OAuth clients (**strongly recommended** for public deployments) |
| `OAUTH_ALLOWED_REDIRECT_PREFIXES` | *(empty — universal mode)* | **Optional strict lockdown mode.** When unset, KILO accepts any valid `https://` redirect URI, `localhost`/`127.0.0.1`, and desktop schemes (`cursor://`, `vscode://`, `vscode-insiders://`, `claude://`, `windsurf://`). Set a comma-separated list of prefixes to restrict OAuth to specific clients only. |
| `MCP_AUTH_DISABLED` | *(unset)* | Set to `true` only for local MCP debugging without Bearer tokens (**never** enable in production) |

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend (Standalone PWA)** | React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons, Local-First `localDb`, Google Identity Services (Drive/Sheets Sync) |
| **Static Hosting (Default)** | GitHub Pages (`gh-pages` / `.github/workflows/deploy-pages.yml`), Cloudflare Pages, or Capacitor APK |
| **Optional Backend (`server/`)** | Node.js 22, Express 5, TypeScript, Zod, SQLite (`better-sqlite3`), `@modelcontextprotocol/sdk` (Streamable HTTP + OAuth 2.1 + API Keys) |
| **Optional Container** | Multi-stage Docker (`node:22-slim`) + Docker Compose |

---

## Project Structure

```text
kilo/
├── client/                  # Standalone mobile-first React + Vite + Tailwind PWA
│   ├── public/videos/       # 171 1:1 ExerciseDB MP4 motion loops & studio posters
│   └── src/
│       ├── localDb/         # 100% client-side offline store + 171 exercises & starter routines
│       ├── services/        # Biomechanics engine & zero-server Google Drive / Sheets sync
│       ├── hooks/           # Mobile PWA History API back-navigation stack
│       ├── tour/            # 8-step interactive spotlight tutorial definition
│       └── components/      # Active Session Logger, Biomechanics Player, Charts, Modals
├── server/                  # Optional self-hosted Express + SQLite + Universal MCP server
│   ├── src/db/              # Schema, SQLite connection, exercise & starter routine seed
│   ├── src/services/        # Shared workoutService (REST + MCP + CSV/JSON portability)
│   ├── src/routes/          # REST API (/api/*)
│   ├── src/oauth/           # Universal OAuth 2.1 + PKCE + DCR + Personal API Keys
│   ├── src/mcp/             # Streamable HTTP MCP server (/mcp)
│   └── tests/               # Vitest + Supertest integration tests
├── docs/
│   ├── deploy-pages.yml     # GitHub Actions workflow template for GitHub Pages PWA deploy
│   ├── mcp-setup.md         # Zero-Server Google Drive Sync vs. Self-Hosted Universal MCP guide
│   └── gemini-mcp-setup.md  # Dedicated Google Gemini Connected Apps (MCP) walkthrough
├── Dockerfile               # Multi-stage Node 22 production build (optional self-hosted mode)
├── docker-compose.yml       # Self-hosted deployment with persistent /data volume
├── .env.example             # Environment variable reference
├── CONTRIBUTING.md          # Contributor guidelines
└── LICENSE                  # MIT License
```

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## License

KILO is open-source software licensed under the [MIT License](LICENSE).
