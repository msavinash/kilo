import crypto from 'node:crypto';
import type { Request } from 'express';
import { getDb } from '../db/index.js';

export const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hour
export const REFRESH_TOKEN_TTL_SECONDS = 30 * 24 * 3600; // 30 days
export const AUTH_CODE_TTL_SECONDS = 300; // 5 minutes

export const SUPPORTED_SCOPES = ['workouts:read', 'workouts:write'] as const;
export const DEFAULT_SCOPE = 'workouts:read workouts:write';

const ALLOWED_DESKTOP_SCHEMES = new Set([
  'cursor:',
  'vscode:',
  'vscode-insiders:',
  'claude:',
  'windsurf:',
]);

export interface McpApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface VerifiedApiKey {
  id: string;
  name: string;
  keyPrefix: string;
}

function ensureApiKeysTable(): void {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS mcp_api_keys (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      last_used_at TEXT,
      revoked INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_mcp_api_keys_hash ON mcp_api_keys(key_hash);
  `);
}

export interface OAuthClientRecord {
  clientId: string;
  clientSecret: string | null;
  clientName: string;
  redirectUris: string[];
  grantTypes: string[];
  responseTypes: string[];
  tokenEndpointAuthMethod: 'none' | 'client_secret_post';
  scope: string;
  createdAt: string;
}

export interface OAuthClientSummary {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  scope: string;
  createdAt: string;
  activeTokens: number;
  lastAuthorizedAt: string | null;
}

export interface OAuthAuthCodeRecord {
  code: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  scope: string;
  expiresAt: number;
  used: boolean;
  createdAt: string;
}

export interface OAuthTokenRecord {
  accessToken: string;
  refreshToken: string;
  clientId: string;
  scope: string;
  expiresAt: number;
  refreshExpiresAt: number;
  revoked: boolean;
  createdAt: string;
}

export function getBaseUrl(req: Request): string {
  const envBase = process.env.PUBLIC_BASE_URL?.trim();
  if (envBase) {
    return envBase.replace(/\/+$/, '');
  }
  const forwardedProto = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'http';
  const forwardedHost = req.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || req.get('host') || `localhost:${process.env.PORT || 3001}`;
  return `${proto}://${host}`.replace(/\/+$/, '');
}

export function isAllowedRedirectUri(uri: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(uri);
  } catch {
    return false;
  }

  // Always allow localhost and 127.0.0.1 over http (any port) for local dev/testing
  if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
    return true;
  }

  // If OAUTH_ALLOWED_REDIRECT_PREFIXES is explicitly set, enforce strict allowlist lockdown mode
  const extraRaw = process.env.OAUTH_ALLOWED_REDIRECT_PREFIXES?.trim();
  if (extraRaw) {
    const extraPrefixes = extraRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const prefix of extraPrefixes) {
      if (uri.startsWith(prefix)) {
        return true;
      }
    }
    return false;
  }

  // Default universal mode: allow any valid https:// redirect URI (Gemini, Claude, ChatGPT, etc.)
  if (parsed.protocol === 'https:' && parsed.hostname.length > 0) {
    return true;
  }

  // Allow common desktop MCP client schemes (Cursor, VS Code, Claude Desktop, Windsurf)
  if (ALLOWED_DESKTOP_SCHEMES.has(parsed.protocol)) {
    return true;
  }

  // Reject unsafe schemes (javascript:, data:, non-localhost http://, etc.)
  return false;
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyPkceS256(codeVerifier: string, codeChallenge: string): boolean {
  if (!codeVerifier || !codeChallenge) return false;
  const computed = crypto.createHash('sha256').update(codeVerifier, 'utf8').digest('base64url');
  return timingSafeStringEqual(computed, codeChallenge);
}

export function normalizeScope(requested?: string | null): string {
  if (!requested || !requested.trim()) {
    return DEFAULT_SCOPE;
  }
  const parts = requested
    .trim()
    .split(/\s+/)
    .filter((s) => (SUPPORTED_SCOPES as readonly string[]).includes(s));
  return parts.length > 0 ? Array.from(new Set(parts)).join(' ') : DEFAULT_SCOPE;
}

function mapClientRow(row: Record<string, unknown>): OAuthClientRecord {
  const parseArr = (val: unknown, fallback: string[]): string[] => {
    try {
      const parsed = JSON.parse(String(val));
      return Array.isArray(parsed) ? parsed.map(String) : fallback;
    } catch {
      return fallback;
    }
  };
  return {
    clientId: String(row.client_id),
    clientSecret: row.client_secret ? String(row.client_secret) : null,
    clientName: String(row.client_name || 'AI Client'),
    redirectUris: parseArr(row.redirect_uris, []),
    grantTypes: parseArr(row.grant_types, ['authorization_code', 'refresh_token']),
    responseTypes: parseArr(row.response_types, ['code']),
    tokenEndpointAuthMethod:
      row.token_endpoint_auth_method === 'client_secret_post' ? 'client_secret_post' : 'none',
    scope: String(row.scope || DEFAULT_SCOPE),
    createdAt: String(row.created_at),
  };
}

export function registerOAuthClient(input: {
  clientName?: string;
  redirectUris: string[];
  grantTypes?: string[];
  responseTypes?: string[];
  tokenEndpointAuthMethod?: 'none' | 'client_secret_post';
  scope?: string;
}): OAuthClientRecord {
  const db = getDb();
  const clientId = `oh_client_${crypto.randomBytes(16).toString('hex')}`;
  const authMethod = input.tokenEndpointAuthMethod === 'client_secret_post' ? 'client_secret_post' : 'none';
  const clientSecret =
    authMethod === 'client_secret_post' ? `oh_secret_${crypto.randomBytes(24).toString('hex')}` : null;
  const clientName = (input.clientName || 'AI Client').trim().slice(0, 120);
  const grantTypes =
    input.grantTypes && input.grantTypes.length > 0
      ? input.grantTypes
      : ['authorization_code', 'refresh_token'];
  const responseTypes = input.responseTypes && input.responseTypes.length > 0 ? input.responseTypes : ['code'];
  const scope = normalizeScope(input.scope);
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO oauth_clients (
      client_id, client_secret, client_name, redirect_uris,
      grant_types, response_types, token_endpoint_auth_method, scope, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    clientId,
    clientSecret,
    clientName,
    JSON.stringify(input.redirectUris),
    JSON.stringify(grantTypes),
    JSON.stringify(responseTypes),
    authMethod,
    scope,
    createdAt
  );

  return {
    clientId,
    clientSecret,
    clientName,
    redirectUris: input.redirectUris,
    grantTypes,
    responseTypes,
    tokenEndpointAuthMethod: authMethod,
    scope,
    createdAt,
  };
}

export function getOAuthClient(clientId: string): OAuthClientRecord | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM oauth_clients WHERE client_id = ?').get(clientId) as
    | Record<string, unknown>
    | undefined;
  return row ? mapClientRow(row) : null;
}

export function listOAuthClients(): OAuthClientSummary[] {
  const db = getDb();
  const nowSec = Math.floor(Date.now() / 1000);
  const rows = db
    .prepare(
      `SELECT
        c.client_id,
        c.client_name,
        c.redirect_uris,
        c.scope,
        c.created_at,
        (
          SELECT COUNT(*)
          FROM oauth_tokens t
          WHERE t.client_id = c.client_id AND t.revoked = 0 AND t.expires_at > ?
        ) AS active_tokens,
        (
          SELECT MAX(t.created_at)
          FROM oauth_tokens t
          WHERE t.client_id = c.client_id
        ) AS last_authorized_at
      FROM oauth_clients c
      ORDER BY c.created_at DESC`
    )
    .all(nowSec) as Array<Record<string, unknown>>;

  return rows.map((row) => {
    let redirectUris: string[] = [];
    try {
      const parsed = JSON.parse(String(row.redirect_uris || '[]'));
      if (Array.isArray(parsed)) redirectUris = parsed.map(String);
    } catch {
      redirectUris = [];
    }
    return {
      clientId: String(row.client_id),
      clientName: String(row.client_name || 'AI Client'),
      redirectUris,
      scope: String(row.scope || DEFAULT_SCOPE),
      createdAt: String(row.created_at),
      activeTokens: Number(row.active_tokens ?? 0),
      lastAuthorizedAt: row.last_authorized_at ? String(row.last_authorized_at) : null,
    };
  });
}

export function deleteOAuthClient(clientId: string): boolean {
  const db = getDb();
  db.prepare('UPDATE oauth_tokens SET revoked = 1 WHERE client_id = ?').run(clientId);
  const result = db.prepare('DELETE FROM oauth_clients WHERE client_id = ?').run(clientId);
  return result.changes > 0;
}

export function createAuthCode(input: {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  codeChallengeMethod?: string;
  scope?: string;
}): OAuthAuthCodeRecord {
  const db = getDb();
  const code = crypto.randomBytes(32).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = nowSec + AUTH_CODE_TTL_SECONDS;
  const createdAt = new Date().toISOString();
  const method = input.codeChallengeMethod || 'S256';
  const scope = normalizeScope(input.scope);

  db.prepare(
    `INSERT INTO oauth_codes (
      code, client_id, redirect_uri, code_challenge, code_challenge_method,
      scope, expires_at, used, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(code, input.clientId, input.redirectUri, input.codeChallenge, method, scope, expiresAt, createdAt);

  return {
    code,
    clientId: input.clientId,
    redirectUri: input.redirectUri,
    codeChallenge: input.codeChallenge,
    codeChallengeMethod: method,
    scope,
    expiresAt,
    used: false,
    createdAt,
  };
}

export function consumeAuthCode(code: string): OAuthAuthCodeRecord | null {
  const db = getDb();
  const tx = db.transaction(() => {
    const row = db.prepare('SELECT * FROM oauth_codes WHERE code = ?').get(code) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;

    const alreadyUsed = Boolean(row.used);
    const expiresAt = Number(row.expires_at);
    const nowSec = Math.floor(Date.now() / 1000);

    if (alreadyUsed || expiresAt <= nowSec) {
      return null;
    }

    const updated = db.prepare('UPDATE oauth_codes SET used = 1 WHERE code = ? AND used = 0').run(code);
    if (updated.changes === 0) {
      return null;
    }

    return {
      code: String(row.code),
      clientId: String(row.client_id),
      redirectUri: String(row.redirect_uri),
      codeChallenge: String(row.code_challenge),
      codeChallengeMethod: String(row.code_challenge_method),
      scope: String(row.scope || DEFAULT_SCOPE),
      expiresAt,
      used: true,
      createdAt: String(row.created_at),
    };
  });

  return tx();
}

export function issueTokenPair(clientId: string, scope?: string): OAuthTokenRecord {
  const db = getDb();
  const accessToken = `oh_at_${crypto.randomBytes(32).toString('base64url')}`;
  const refreshToken = `oh_rt_${crypto.randomBytes(32).toString('base64url')}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = nowSec + ACCESS_TOKEN_TTL_SECONDS;
  const refreshExpiresAt = nowSec + REFRESH_TOKEN_TTL_SECONDS;
  const normalizedScope = normalizeScope(scope);
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO oauth_tokens (
      access_token, refresh_token, client_id, scope,
      expires_at, refresh_expires_at, revoked, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(accessToken, refreshToken, clientId, normalizedScope, expiresAt, refreshExpiresAt, createdAt);

  return {
    accessToken,
    refreshToken,
    clientId,
    scope: normalizedScope,
    expiresAt,
    refreshExpiresAt,
    revoked: false,
    createdAt,
  };
}

export function verifyAccessToken(accessToken: string): OAuthTokenRecord | null {
  if (!accessToken) return null;
  const db = getDb();
  const nowSec = Math.floor(Date.now() / 1000);
  const row = db
    .prepare(
      `SELECT * FROM oauth_tokens
       WHERE access_token = ? AND revoked = 0 AND expires_at > ?`
    )
    .get(accessToken, nowSec) as Record<string, unknown> | undefined;

  if (!row) return null;

  return {
    accessToken: String(row.access_token),
    refreshToken: String(row.refresh_token),
    clientId: String(row.client_id),
    scope: String(row.scope || DEFAULT_SCOPE),
    expiresAt: Number(row.expires_at),
    refreshExpiresAt: Number(row.refresh_expires_at ?? 0),
    revoked: Boolean(row.revoked),
    createdAt: String(row.created_at),
  };
}

export function rotateRefreshToken(refreshToken: string, clientId?: string): OAuthTokenRecord | null {
  if (!refreshToken) return null;
  const db = getDb();
  const nowSec = Math.floor(Date.now() / 1000);

  const tx = db.transaction(() => {
    const row = db
      .prepare(
        `SELECT * FROM oauth_tokens
         WHERE refresh_token = ? AND revoked = 0 AND (refresh_expires_at IS NULL OR refresh_expires_at > ?)`
      )
      .get(refreshToken, nowSec) as Record<string, unknown> | undefined;

    if (!row) return null;
    if (clientId && String(row.client_id) !== clientId) {
      return null;
    }

    db.prepare('UPDATE oauth_tokens SET revoked = 1 WHERE refresh_token = ?').run(refreshToken);

    const newAccessToken = `oh_at_${crypto.randomBytes(32).toString('base64url')}`;
    const newRefreshToken = `oh_rt_${crypto.randomBytes(32).toString('base64url')}`;
    const expiresAt = nowSec + ACCESS_TOKEN_TTL_SECONDS;
    const refreshExpiresAt = nowSec + REFRESH_TOKEN_TTL_SECONDS;
    const scope = String(row.scope || DEFAULT_SCOPE);
    const createdAt = new Date().toISOString();
    const tokenClientId = String(row.client_id);

    db.prepare(
      `INSERT INTO oauth_tokens (
        access_token, refresh_token, client_id, scope,
        expires_at, refresh_expires_at, revoked, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(newAccessToken, newRefreshToken, tokenClientId, scope, expiresAt, refreshExpiresAt, createdAt);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      clientId: tokenClientId,
      scope,
      expiresAt,
      refreshExpiresAt,
      revoked: false,
      createdAt,
    };
  });

  return tx();
}

function hashApiKey(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export function listApiKeys(): McpApiKeySummary[] {
  ensureApiKeysTable();
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT id, name, key_prefix, created_at, last_used_at
       FROM mcp_api_keys
       WHERE revoked = 0
       ORDER BY created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    keyPrefix: String(row.key_prefix),
    createdAt: String(row.created_at),
    lastUsedAt: row.last_used_at ? String(row.last_used_at) : null,
  }));
}

export function createApiKey(name: string): { key: McpApiKeySummary; token: string } {
  ensureApiKeysTable();
  const db = getDb();
  const id = `key_${crypto.randomBytes(12).toString('hex')}`;
  const cleanName = (name || 'Personal API Key').trim().slice(0, 100) || 'Personal API Key';
  const token = `kilo_${crypto.randomBytes(16).toString('hex')}`;
  const keyPrefix = `${token.slice(0, 9)}...`;
  const keyHash = hashApiKey(token);
  const createdAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO mcp_api_keys (id, name, key_prefix, key_hash, created_at, last_used_at, revoked)
     VALUES (?, ?, ?, ?, ?, NULL, 0)`
  ).run(id, cleanName, keyPrefix, keyHash, createdAt);

  return {
    key: {
      id,
      name: cleanName,
      keyPrefix,
      createdAt,
      lastUsedAt: null,
    },
    token,
  };
}

export function revokeApiKey(id: string): boolean {
  ensureApiKeysTable();
  const db = getDb();
  const result = db.prepare('UPDATE mcp_api_keys SET revoked = 1 WHERE id = ? AND revoked = 0').run(id);
  return result.changes > 0;
}

export function verifyApiKey(token: string): VerifiedApiKey | null {
  if (!token || !token.startsWith('kilo_')) {
    return null;
  }
  ensureApiKeysTable();
  const db = getDb();
  const keyHash = hashApiKey(token);
  const row = db
    .prepare(
      `SELECT id, name, key_prefix
       FROM mcp_api_keys
       WHERE key_hash = ? AND revoked = 0`
    )
    .get(keyHash) as Record<string, unknown> | undefined;

  if (!row) {
    return null;
  }

  db.prepare('UPDATE mcp_api_keys SET last_used_at = ? WHERE id = ?').run(new Date().toISOString(), String(row.id));

  return {
    id: String(row.id),
    name: String(row.name),
    keyPrefix: String(row.key_prefix),
  };
}
