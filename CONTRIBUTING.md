# Contributing to KILO

Thank you for your interest in contributing to **KILO**! KILO is an open-source, self-hosted, mobile-first personal workout tracker built for precision personal strength logging, with a **Universal MCP server (OAuth 2.1 + Personal API Keys)** for Gemini, Claude, ChatGPT, Cursor, VS Code, or any MCP client.

## Core Principles

Before opening a PR or issue, please keep KILO's guiding principles in mind:

1. **Personal tracking only** — No social feeds, followers, likes, public profiles, or social sharing. KILO is strictly for your own training data.
2. **Mobile-first 1:1 ergonomics** — Every UI change must feel crisp and thumb-friendly on mobile viewports (`390×844` and up) with zero horizontal scroll, safe-area support, and dark-mode fidelity.
3. **Self-hosted & local-first** — SQLite (`better-sqlite3`) keeps deployment single-container and zero-dependency. Keep your data portable via workout CSV and JSON import/export.
4. **Standards-compliant Universal MCP & OAuth 2.1** — Changes to `/mcp` or `/oauth` must preserve RFC 9728, RFC 8414, RFC 7591 (Dynamic Client Registration), PKCE `S256`, and Personal API Key (`kilo_...`) compatibility across all MCP clients.

## Development Setup

### Prerequisites

- **Node.js 22+** (LTS) and `npm`
- Native build toolchain for `better-sqlite3` (Xcode Command Line Tools on macOS, `build-essential` + `python3` on Linux)

### Getting Started

```bash
git clone https://github.com/your-org/kilo.git
cd kilo
cp .env.example .env

# Install dependencies
npm install
npm --prefix server install
npm --prefix client install

# Run backend (port 3001) + Vite mobile PWA dev server concurrently
npm run dev
```

The Vite dev server proxies `/api`, `/mcp`, `/oauth`, and `/.well-known` to `http://localhost:3001`.

### Project Structure

```text
kilo/
├── client/                  # React + Vite + TypeScript + Tailwind mobile PWA
│   ├── public/              # PWA manifest & icons
│   └── src/                 # Workout logger, History, Exercises, Settings
├── server/                  # Express + TypeScript + SQLite backend
│   ├── src/
│   │   ├── db/              # SQLite schema, connection, 150+ exercise seed
│   │   ├── services/        # Shared workoutService (used by REST & MCP)
│   │   ├── routes/          # REST API (/api/*)
│   │   ├── oauth/           # OAuth 2.1 + PKCE + DCR (/.well-known/*, /oauth/*)
│   │   └── mcp/             # Streamable HTTP MCP server (/mcp)
│   └── tests/               # Vitest + Supertest API & MCP/OAuth tests
├── docs/                    # Setup guides (including Gemini MCP setup)
├── Dockerfile               # Multi-stage Node 22 production image
└── docker-compose.yml       # Single-command self-hosted deployment
```

## Running Tests & Builds

Before submitting a pull request, make sure all checks pass:

```bash
# Run backend REST API + OAuth 2.1 + MCP tests
npm test

# Verify full production build (client + server)
npm run build
```

## Pull Request Guidelines

1. **Fork & branch** from `main` using a descriptive branch name (e.g. `feat/plate-calculator`, `fix/rest-timer-audio`).
2. **Keep PRs focused** on a single feature or fix.
3. **Add tests** for backend services, API endpoints, CSV import/export, or MCP/OAuth changes in `server/tests/`.
4. **Verify mobile UI** at `390×844` (dark & light mode) for any `client/` changes, and attach before/after screenshots to your PR description.
5. **Follow TypeScript strictness** — avoid `any` where types can be cleanly defined.

## Reporting Issues

When opening an issue, please include:
- Steps to reproduce
- Environment (OS, Node version or Docker image, browser / mobile device, or Gemini client)
- Relevant logs (redact any `KILO_PIN` or Bearer tokens!)

## License

By contributing to KILO, you agree that your contributions will be licensed under the [MIT License](LICENSE).
