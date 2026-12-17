# Connecting KILO to Google Gemini (MCP + OAuth 2.1)

> **Looking to connect Claude, ChatGPT, Cursor, VS Code, Windsurf, or any other MCP client?**
> KILO's MCP server is **100% model-agnostic** and supports both OAuth 2.1 and Personal API Keys (`kilo_...`). See the **[Universal AI & MCP Setup Guide](mcp-setup.md)** for all clients.

This guide walks specifically through connecting your self-hosted KILO instance to **Google Gemini Connected Apps** (web & mobile) via `https://<your-domain>/mcp` with **zero third-party middleware or paywalls**.

---

## How It Works Under the Hood

When you add `https://<your-domain>/mcp` as a Custom App in Google Gemini, Gemini automatically performs the full OAuth 2.1 discovery and handshake with your KILO server:

1. **Protected Resource Discovery (RFC 9728)** — Gemini sends an unauthenticated request to `POST /mcp`, receives `401 Unauthorized` with:
   ```http
   WWW-Authenticate: Bearer resource_metadata="https://<your-domain>/.well-known/oauth-protected-resource"
   ```
   and fetches `GET /.well-known/oauth-protected-resource` (or `/.well-known/oauth-protected-resource/mcp`).
2. **Authorization Server Metadata (RFC 8414)** — Gemini fetches `GET /.well-known/oauth-authorization-server` to locate `/oauth/register`, `/oauth/authorize`, and `/oauth/token`.
3. **Dynamic Client Registration (RFC 7591)** — Gemini registers itself via `POST /oauth/register` with its callback URL (`https://oauth-redirect.googleusercontent.com/r/...` or `/a/...`). By default KILO accepts any valid `https://` redirect URI (or you can lock it down to Google-only via `OAUTH_ALLOWED_REDIRECT_PREFIXES`).
4. **User Approval + PKCE (`S256`)** — Gemini opens your KILO approval screen (`GET /oauth/authorize`), showing the requesting client name and redirect host. If `KILO_PIN` is set, you enter your PIN and tap **Approve**. KILO issues a single-use, 5-minute authorization code bound to Gemini's `code_challenge`.
5. **Token Exchange & Refresh** — Gemini exchanges the authorization code + `code_verifier` at `POST /oauth/token` for an opaque Bearer `access_token` (1 hour) and `refresh_token` (30 days), stored locally in your SQLite database (`oauth_tokens`).

---

## Step 1: Secure & Configure Your Instance

Google Gemini requires a **public HTTPS endpoint** to reach your MCP server. Before exposing KILO to the internet, set these environment variables:

```bash
# Required: Your public HTTPS origin (NO trailing slash)
PUBLIC_BASE_URL=https://kilo.yourdomain.com

# Strongly recommended: PIN required on /oauth/authorize to approve AI clients
KILO_PIN=choose-a-strong-pin-or-passphrase

# Persistent SQLite database path
DATABASE_PATH=/data/kilo.db
PORT=3001

# Optional: Restrict OAuth redirect URIs strictly to Google Gemini only
# (leave blank to allow Gemini, Claude, ChatGPT, and any other https:// MCP client)
# OAUTH_ALLOWED_REDIRECT_PREFIXES=https://oauth-redirect.googleusercontent.com/r/,https://oauth-redirect.googleusercontent.com/a/
```

> **Security note:** If `KILO_PIN` is left blank, anyone who discovers your URL could approve an OAuth client on `/oauth/authorize`. Always set a strong `KILO_PIN` before hosting KILO on a public URL.

---

## Step 2: Deploy Over HTTPS

Choose any HTTPS hosting option below. All of them work out of the box with KILO's `Dockerfile`.

### Option A: Cloudflare Tunnel (Free, Self-Hosted at Home / VPS)

```bash
# Start KILO locally with Docker Compose
docker compose up -d

# Expose http://localhost:3001 over HTTPS
cloudflared tunnel login
cloudflared tunnel create kilo
cloudflared tunnel route dns kilo kilo.yourdomain.com
cloudflared tunnel run --url http://localhost:3001 kilo
```

### Option B: Google Cloud Run

```bash
gcloud run deploy kilo \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --port 3001 \
  --set-env-vars "KILO_PIN=your-secret-pin,DATABASE_PATH=/data/kilo.db"

# After first deploy, set PUBLIC_BASE_URL to your assigned Cloud Run URL:
gcloud run services update kilo \
  --region us-central1 \
  --update-env-vars "PUBLIC_BASE_URL=https://kilo-xxxx.run.app"
```

> **Persistence tip:** Attach a persistent volume mounted at `/data` so `/data/kilo.db` persists across Cloud Run revisions.

### Option C: Railway

1. Create a new Railway project from your GitHub fork of KILO (auto-detects `Dockerfile`).
2. Add a **Volume** mounted at `/data`.
3. Set `PORT=3001`, `DATABASE_PATH=/data/kilo.db`, `KILO_PIN=your-secret-pin`, and `PUBLIC_BASE_URL=https://<your-railway-domain>.up.railway.app`.

### Option D: Fly.io

```bash
fly launch --no-deploy --internal-port 3001
fly volumes create kilo_data --size 1
# Mount kilo_data at /data in fly.toml, then:
fly secrets set \
  PUBLIC_BASE_URL="https://<your-app>.fly.dev" \
  DATABASE_PATH="/data/kilo.db" \
  KILO_PIN="your-secret-pin"
fly deploy
```

---

## Step 3: Connect in Google Gemini

1. Verify your public metadata endpoints return HTTPS URLs:
   ```bash
   curl -s https://<your-domain>/api/health
   curl -s https://<your-domain>/.well-known/oauth-authorization-server
   ```
2. Open **Google Gemini** (web or mobile) → **Settings → Connected Apps** (or **Extensions / Custom Apps**).
3. Choose **Add Custom App** (MCP server) and enter:
   ```text
   https://<your-domain>/mcp
   ```
   Leave Client ID and Client Secret blank (OAuth 2.1 Dynamic Client Registration is automatic).
4. On your KILO approval screen, enter your `KILO_PIN` (if configured) and tap **Approve**.

---

## Example Prompts to Try in Gemini

- *"Log my Push workout from today: Bench Press 80kg × 8, 85kg × 6, 85kg × 6; Incline Dumbbell Press 30kg × 10, 30kg × 9; Lateral Raise 12kg × 15 × 3."*
- *"Update my Push routine in place: bump Bench Press target weight to 85kg and add 3 sets of Cable Tricep Pushdown at the end."*
- *"What's my Bench Press 1RM trend over the last 10 sessions?"*
- *"Show my workouts from the last 14 days and highlight any new personal records."*

For the full 14-tool reference, Personal API Keys (`kilo_...`), and setup steps for **Claude**, **ChatGPT**, **Cursor**, **VS Code**, and **Windsurf**, see **[docs/mcp-setup.md](mcp-setup.md)**.
