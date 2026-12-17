# Connecting KILO to AI (Zero-Server Sync & Universal MCP)

KILO gives you **two** clean ways to connect your training data to **Google Gemini**, **Claude**, **ChatGPT**, **Cursor**, **VS Code**, **Windsurf**, or any AI assistant:

| Feature | Option A: Zero-Server Google Drive Sync **(Recommended)** | Option B: Optional Self-Hosted Universal MCP (`server/`) |
| --- | --- | --- |
| **Hosting Cost** | **$0** (runs 100% in your browser via GitHub Pages / static PWA) | Self-hosted (Docker / Cloudflare Tunnel / Cloud Run / Railway / Fly.io) |
| **Setup Complexity** | Low — connect Google Drive in Settings (or use 1-Tap Copy AI Summary immediately) | Medium — deploy `server/` over HTTPS |
| **Works With** | **Google Gemini** (via `@Google Drive`, including Gemini Plus), **Claude** & **ChatGPT** (Google Drive connectors or 1-Tap Markdown summary) | **Any MCP client**: Gemini Connected Apps, Claude.ai, Claude Desktop, Claude Code, ChatGPT, Cursor, VS Code, Windsurf, custom scripts |
| **Capabilities** | **Read & coach**: AI analyzes your live `KILO — Workouts` Google Sheet (`Workouts`, `Sets`, `Routines`, `PRs` tabs) for 1RM trends, volume, and next-session targets | **Full two-way read & write**: AI can read history/PRs **and** call 14 MCP tools to log workouts, create routines, and update routines in place |
| **Auth Model** | Client-side Google Identity Services (`drive.file` + `spreadsheets` — only touches KILO's own sheet) | **OAuth 2.1 + PKCE + DCR** (web/mobile AI) and **Personal API Keys (`kilo_...`)** (desktop/IDE clients) |

---

## Option A: Zero-Server Google Drive Sync (Recommended — $0 Hosting)

If you use KILO's standalone zero-hosting PWA (e.g., deployed free on GitHub Pages), you don't need to run any server at all.

### Fastest Option: 1-Tap AI Summary (Zero Setup)

1. Open KILO → **Settings** → **Zero-Server AI Sync**.
2. Tap **Copy AI Summary for Gemini / Claude / ChatGPT**.
3. Paste into any AI chat and ask for progression advice, deload planning, or routine adjustments.

### Automatic Google Drive / Google Sheets Sync

1. Open KILO → **Settings** → **Zero-Server AI Sync (Google Drive → Gemini, Claude, ChatGPT)**.
2. If your deployment doesn't already include `VITE_GOOGLE_CLIENT_ID`, create a free **Web application** OAuth Client ID in [Google Cloud Console](https://console.cloud.google.com/apis/credentials) (enable the **Google Drive API** and **Google Sheets API**, add your PWA origin under *Authorized JavaScript origins*), and paste the Client ID into Settings.
3. Tap **Connect Google Drive** and authorize access (KILO requests only `drive.file` and `spreadsheets` so it can only access the sheet it creates).
4. Whenever you finish a workout (or tap **Sync Now**), KILO automatically updates a structured Google Sheet in your Drive named **`KILO — Workouts`** with four tabs:
   - `Workouts` (date, title, duration, volume, sets, PR count)
   - `Sets` (every exercise, set type, weight, reps, RPE, PR flags)
   - `Routines` (your saved splits and target sets/reps/weights)
   - `PRs` (heaviest weight, estimated 1RM, best set volume per exercise)
5. Ask **Google Gemini** (web or mobile, with Google Workspace / Drive enabled):
   > *`"@Google Drive analyze my KILO — Workouts sheet — what's my Bench Press 1RM trend and what should I lift today?"`*

You can also connect the same Google Sheet to **Claude** or **ChatGPT** via their built-in Google Drive integrations.

---

## Option B: Optional Self-Hosted Universal MCP Server (`server/`)

For power users who want **two-way AI tool calling** (letting Gemini, Claude, ChatGPT, Cursor, or VS Code directly log workouts and update routines in place), KILO includes a built-in, model-agnostic **Streamable HTTP Model Context Protocol (MCP)** server at `/mcp` with **zero third-party middleware or paywalls**.

### Two Ways to Authenticate with `/mcp`

| Method | Best For | How It Works |
| --- | --- | --- |
| **1. OAuth 2.1 (Recommended)** | Web & mobile AI apps (**Google Gemini**, **Claude.ai**, **ChatGPT**, etc.) | Automatic discovery (`/.well-known/*`) + Dynamic Client Registration (RFC 7591) + PKCE (`S256`). Paste `https://<your-domain>/mcp` and approve on your KILO screen. |
| **2. Personal API Keys (`kilo_...`)** | Developer & desktop clients (**Cursor**, **Claude Code**, **Claude Desktop**, **VS Code**, **Windsurf**, **MCP Inspector**, custom scripts) | Generate a key in **Settings → Advanced / Self-Hosted MCP** and pass `Authorization: Bearer kilo_...` in your MCP client config. |

Both methods work side by side on the same `/mcp` endpoint and can be revoked individually at any time from Settings.

---

### Step 1: Secure & Host `server/`

#### Local vs. Remote Clients

- **Local clients** (Cursor, Claude Code, VS Code, Windsurf, MCP Inspector on the same machine) can connect directly to `http://localhost:3001/mcp` using a Personal API Key (`kilo_...`).
- **Cloud web & mobile AI apps** (Google Gemini, Claude.ai, ChatGPT) require a **public HTTPS URL** (`https://<your-domain>/mcp`).

#### Recommended Environment Variables

Before exposing `server/` to the internet, configure:

```bash
# Required for public/HTTPS deployments (NO trailing slash)
PUBLIC_BASE_URL=https://kilo.yourdomain.com

# Strongly recommended: PIN required on /oauth/authorize to approve new OAuth clients
KILO_PIN=choose-a-strong-pin-or-passphrase

# Persistent SQLite database path
DATABASE_PATH=/data/kilo.db
PORT=3001

# Optional strict lockdown mode for OAuth redirect URIs (leave empty for universal mode):
# By default, any valid https:// redirect URI, localhost/127.0.0.1, and desktop schemes
# (cursor://, vscode://, vscode-insiders://, claude://, windsurf://) are allowed.
# Set a comma-separated list of prefixes to restrict OAuth to specific clients only:
# OAUTH_ALLOWED_REDIRECT_PREFIXES=https://oauth-redirect.googleusercontent.com/r/,https://claude.ai/api/mcp/auth_callback
```

> **Security note:** Always set a strong `KILO_PIN` when hosting KILO on a public URL so only you can approve OAuth connections on `/oauth/authorize`.

#### Quick HTTPS Deployment Options

- **Cloudflare Tunnel (Free, Home Server / VPS):**
  ```bash
  docker compose up -d
  cloudflared tunnel run --url http://localhost:3001 kilo
  ```
- **Google Cloud Run:**
  ```bash
  gcloud run deploy kilo --source . --region us-central1 --allow-unauthenticated --port 3001 \
    --set-env-vars "PUBLIC_BASE_URL=https://<your-service>.run.app,KILO_PIN=your-secret-pin,DATABASE_PATH=/data/kilo.db"
  ```
  *(Mount a persistent volume at `/data` so `/data/kilo.db` survives revisions.)*
- **Railway:** Deploy from your fork (auto-detects `Dockerfile`), attach a volume at `/data`, generate a public domain, and set `PUBLIC_BASE_URL`, `KILO_PIN`, `DATABASE_PATH=/data/kilo.db`, and `PORT=3001`.
- **Fly.io:** `fly launch --no-deploy --internal-port 3001`, create and mount `kilo_data` at `/data`, set secrets (`PUBLIC_BASE_URL`, `KILO_PIN`, `DATABASE_PATH=/data/kilo.db`), and run `fly deploy`.

#### Verify Endpoints

```bash
curl -s https://<your-domain>/api/health
curl -s https://<your-domain>/.well-known/oauth-authorization-server
curl -s https://<your-domain>/.well-known/oauth-protected-resource
curl -s https://<your-domain>/.well-known/oauth-protected-resource/mcp
```

Confirm that `issuer`, `authorization_endpoint`, `token_endpoint`, and `registration_endpoint` all use your `https://<your-domain>` origin.

---

### Step 2: Connect Your MCP Client

#### Google Gemini (Web & Mobile — OAuth 2.1)

1. Open **Google Gemini** → **Settings → Connected Apps** (or **Extensions / Custom Apps**).
2. Click **Add Custom App** (MCP server).
3. Enter your MCP URL:
   ```text
   https://<your-domain>/mcp
   ```
   Leave Client ID and Client Secret blank — Gemini uses automatic OAuth 2.1 Dynamic Client Registration.
4. When redirected to your KILO approval page (**"Connect `<client_name>` to KILO"**), verify the client details, enter your `KILO_PIN`, and tap **Approve**.

*(See [docs/gemini-mcp-setup.md](gemini-mcp-setup.md) for additional Gemini-specific notes.)*

#### Claude (Claude.ai, Claude Desktop & Claude Code)

- **Claude.ai (Web & Mobile — OAuth 2.1):** Open **Settings → Connectors → Add Custom Connector**, paste `https://<your-domain>/mcp`, and complete the OAuth 2.1 approval flow.
- **Claude Code (CLI — Personal API Key):** Generate an `kilo_...` key in **Settings → Advanced / Self-Hosted MCP → Personal API Keys**, then run:
  ```bash
  claude mcp add --transport http kilo https://<your-domain>/mcp \
    --header "Authorization: Bearer kilo_your_api_key_here"
  ```
- **Claude Desktop (`claude_desktop_config.json` — Personal API Key):**
  ```json
  {
    "mcpServers": {
      "kilo": {
        "url": "https://<your-domain>/mcp",
        "headers": {
          "Authorization": "Bearer kilo_your_api_key_here"
        }
      }
    }
  }
  ```

#### ChatGPT (Web & Mobile — OAuth 2.1)

1. Open **ChatGPT** → **Settings → Connectors** (enable Developer Mode / Custom Connectors if prompted).
2. Click **Add Custom MCP** (or **Create Connector**) and paste `https://<your-domain>/mcp`.
3. Select **OAuth** authentication (Dynamic Client Registration is handled automatically) and approve on your KILO consent screen.

#### Cursor, VS Code, Windsurf & Any MCP Client (Personal API Key)

1. In KILO, go to **Settings → Advanced / Self-Hosted MCP → Personal API Keys**, enter a label (e.g., `Cursor`, `VS Code`, `Windsurf`), and click **Generate Key**.
2. Copy the `kilo_...` token immediately (it is shown once and stored SHA-256 hashed in SQLite).
3. Add to your MCP config:

**Cursor (`.cursor/mcp.json`) & Windsurf:**
```json
{
  "mcpServers": {
    "kilo": {
      "url": "http://localhost:3001/mcp",
      "headers": {
        "Authorization": "Bearer kilo_your_api_key_here"
      }
    }
  }
}
```

**VS Code (`.vscode/mcp.json`):**
```json
{
  "servers": {
    "kilo": {
      "type": "http",
      "url": "http://localhost:3001/mcp",
      "headers": {
        "Authorization": "Bearer kilo_your_api_key_here"
      }
    }
  }
}
```

**Quick `curl` Verification:**
```bash
curl -s -X POST http://localhost:3001/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -H "Authorization: Bearer kilo_your_api_key_here" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

---

### How OAuth 2.1 Works Under the Hood

1. **Protected Resource Metadata (RFC 9728):** Unauthenticated requests to `/mcp` return `401 Unauthorized` with `WWW-Authenticate: Bearer resource_metadata="<baseUrl>/.well-known/oauth-protected-resource"`. Both `GET /.well-known/oauth-protected-resource` and `GET /.well-known/oauth-protected-resource/mcp` are served.
2. **Authorization Server Metadata (RFC 8414):** `GET /.well-known/oauth-authorization-server` advertises `/oauth/register`, `/oauth/authorize`, and `/oauth/token` with `code_challenge_methods_supported: ["S256"]`.
3. **Dynamic Client Registration (RFC 7591):** `POST /oauth/register` registers the client in SQLite (`oauth_clients`). By default, any valid `https://` redirect URI, `http://localhost:*`, `http://127.0.0.1:*`, and desktop schemes (`cursor://`, `vscode://`, `vscode-insiders://`, `claude://`, `windsurf://`) are accepted, while unsafe schemes (`javascript:`, `data:`, non-localhost `http://`) are always rejected. Set `OAUTH_ALLOWED_REDIRECT_PREFIXES` for strict allowlist lockdown.
4. **User Consent + PKCE (`S256`):** `GET/POST /oauth/authorize` renders a dark-mode consent screen displaying the requesting client name and redirect host, optionally gated by `KILO_PIN`.
5. **Token Exchange & Refresh:** `POST /oauth/token` verifies the PKCE `S256` `code_verifier`, consumes the single-use 5-minute auth code, and issues an opaque Bearer `access_token` (1h) + rotating `refresh_token` (30d).

---

### Example Prompts (Any AI Model)

- **Log a completed workout (MCP):**
  > *"Log my Push workout from today: Bench Press 80kg × 8, 85kg × 6, 85kg × 6; Incline Dumbbell Press 30kg × 10, 30kg × 9; Lateral Raise 12kg × 15 × 3."*
- **Update an existing routine in place (MCP — zero duplicate routines):**
  > *"Update my Push routine in place: bump Bench Press target weight to 85kg and add 3 sets of Cable Tricep Pushdown at the end."*
- **Check progression & estimated 1RM trends (Drive Sync or MCP):**
  > *"What's my Bench Press 1RM trend over the last 10 sessions?"*
- **Review recent training & PRs (Drive Sync or MCP):**
  > *"Show my workouts from the last 14 days and highlight any new personal records."*

---

### Available MCP Tools (14 Tools)

| Tool | Description |
| --- | --- |
| `get_recent_workouts` | List recent workouts with pagination (`limit`, `offset`) |
| `get_workout` | Fetch full details, sets, and PRs for a specific workout |
| `log_workout` | Log a new workout with exercises, sets, weight, reps, RPE, set types, and supersets (auto-computes PRs) |
| `update_workout` | Modify an existing logged workout |
| `delete_workout` | Delete a workout by ID |
| `get_routines` | List all saved routines and folders |
| `create_routine` | Create a new routine with target sets, reps, weight, rest timers, and notes |
| `update_routine` | Update an existing routine **in place** without creating duplicates |
| `delete_routine` | Delete a routine by ID |
| `search_exercises` | Search the 167 built-in and custom exercise library by name, muscle group, or equipment |
| `create_custom_exercise` | Add a new custom exercise to your library |
| `get_exercise_history` | Get past sessions and set history for an exercise (by ID or name) |
| `get_personal_records` | List personal records (heaviest weight, estimated 1RM, best set volume) |
| `get_workout_stats` | Aggregate workout stats over the last `N` days |

---

### Managing & Revoking Access

Open **Settings → Advanced / Self-Hosted MCP** inside KILO at any time to revoke any Personal API Key (`kilo_...`) or Connected OAuth Client.

### Troubleshooting

- **OAuth fails immediately after pasting the URL:** Ensure `PUBLIC_BASE_URL` matches your exact `https://` origin (no trailing slash) so `/.well-known/oauth-authorization-server` advertises HTTPS URLs.
- **Redirect URI rejected:** If you set `OAUTH_ALLOWED_REDIRECT_PREFIXES`, make sure your client's callback URL prefix is listed (or unset it to allow any valid `https://` redirect URI).
- **`401 Unauthorized` with a Personal API Key:** Confirm the header is `Authorization: Bearer kilo_...` and that the key has not been revoked in Settings.
- **Database resets after container restart:** Verify your volume is mounted at `/data` and `DATABASE_PATH=/data/kilo.db`.
