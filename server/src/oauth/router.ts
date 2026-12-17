import express, { type Request, type Response, type Router } from 'express';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  SUPPORTED_SCOPES,
  consumeAuthCode,
  createApiKey,
  createAuthCode,
  deleteOAuthClient,
  getBaseUrl,
  getOAuthClient,
  isAllowedRedirectUri,
  issueTokenPair,
  listApiKeys,
  listOAuthClients,
  normalizeScope,
  registerOAuthClient,
  revokeApiKey,
  rotateRefreshToken,
  timingSafeStringEqual,
  verifyPkceS256,
} from './store.js';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderApprovalPage(params: {
  clientId: string;
  clientName: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  state: string;
  scope: string;
  requirePin: boolean;
  errorMessage?: string;
}): string {
  const scopes = params.scope.split(/\s+/).filter(Boolean);
  const scopeLabels: Record<string, string> = {
    'workouts:read': 'Read your workouts, routines, exercise history, PRs, and stats',
    'workouts:write': 'Log new workouts, update routines in place, and create custom exercises',
  };

  const scopeListHtml = scopes
    .map((s) => `<li><span class="badge">${escapeHtml(s)}</span> ${escapeHtml(scopeLabels[s] ?? s)}</li>`)
    .join('');

  const pinSection = params.requirePin
    ? `
      <div class="field">
        <label for="pin">KILO Security PIN</label>
        <input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="one-time-code" placeholder="Enter your KILO_PIN" required autofocus />
      </div>
    `
    : `
      <div class="note">
        <strong>Tip:</strong> One-tap approval is enabled. If you host KILO on a public URL, set the <code>KILO_PIN</code> environment variable to require a PIN before authorizing AI clients.
      </div>
    `;

  const errorBanner = params.errorMessage
    ? `<div class="error" role="alert">${escapeHtml(params.errorMessage)}</div>`
    : '';

  let redirectHost = params.redirectUri;
  try {
    const parsed = new URL(params.redirectUri);
    redirectHost = parsed.host ? `${parsed.protocol}//${parsed.host}` : parsed.protocol;
  } catch {
    redirectHost = params.redirectUri;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Connect ${escapeHtml(params.clientName)} to KILO</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #0b0e14;
      --surface: #141923;
      --border: #242c3c;
      --text: #f3f6fc;
      --muted: #98a2b3;
      --accent: #3b82f6;
      --accent-hover: #2563eb;
      --danger: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 24px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    .logo {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 14px;
      letter-spacing: 0.02em;
      color: var(--accent);
      margin-bottom: 12px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 22px;
      line-height: 1.25;
    }
    .subtitle {
      margin: 0 0 20px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.5;
    }
    .scopes {
      list-style: none;
      padding: 0;
      margin: 0 0 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .scopes li {
      font-size: 13px;
      line-height: 1.45;
      color: #d0d7e2;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 600;
      color: #93c5fd;
      background: rgba(59, 130, 246, 0.16);
      border-radius: 6px;
      padding: 2px 6px;
      margin-right: 6px;
    }
    .field {
      margin-bottom: 16px;
    }
    .field label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 6px;
    }
    .field input {
      width: 100%;
      padding: 12px 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: #0d1118;
      color: var(--text);
      font-size: 16px;
      outline: none;
    }
    .field input:focus {
      border-color: var(--accent);
    }
    .note {
      font-size: 12px;
      line-height: 1.45;
      color: var(--muted);
      background: rgba(59, 130, 246, 0.08);
      border: 1px solid rgba(59, 130, 246, 0.22);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 18px;
    }
    .note code {
      color: #bfdbfe;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .error {
      font-size: 13px;
      color: #fecaca;
      background: rgba(239, 68, 68, 0.14);
      border: 1px solid rgba(239, 68, 68, 0.35);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 16px;
    }
    .actions {
      display: flex;
      gap: 10px;
    }
    button {
      flex: 1;
      border: none;
      border-radius: 12px;
      padding: 13px 16px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary {
      background: var(--accent);
      color: #fff;
    }
    .btn-primary:hover {
      background: var(--accent-hover);
    }
    .btn-secondary {
      background: #1f2736;
      color: var(--text);
    }
    .client-box {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 18px;
      font-size: 13px;
    }
    .client-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 4px 0;
    }
    .client-label {
      color: var(--muted);
      flex-shrink: 0;
    }
    .client-value {
      color: var(--text);
      font-weight: 600;
      text-align: right;
      word-break: break-all;
    }
    .meta {
      margin-top: 16px;
      font-size: 11px;
      color: #6b7280;
      word-break: break-all;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="logo">KILO • OAuth 2.1</div>
    <h1>Connect ${escapeHtml(params.clientName)} to KILO</h1>
    <p class="subtitle">
      Review the requesting client below before granting access to your personal KILO workout data.
    </p>
    <div class="client-box">
      <div class="client-row">
        <span class="client-label">Client</span>
        <span class="client-value">${escapeHtml(params.clientName)}</span>
      </div>
      <div class="client-row">
        <span class="client-label">Redirect host</span>
        <span class="client-value">${escapeHtml(redirectHost)}</span>
      </div>
    </div>
    ${errorBanner}
    <ul class="scopes">${scopeListHtml}</ul>
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(params.clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(params.redirectUri)}" />
      <input type="hidden" name="response_type" value="${escapeHtml(params.responseType)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(params.codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(params.codeChallengeMethod)}" />
      <input type="hidden" name="state" value="${escapeHtml(params.state)}" />
      <input type="hidden" name="scope" value="${escapeHtml(params.scope)}" />
      ${pinSection}
      <div class="actions">
        <button class="btn-secondary" type="submit" name="action" value="deny">Deny</button>
        <button class="btn-primary" type="submit" name="action" value="approve">Approve</button>
      </div>
    </form>
    <div class="meta">Redirect: ${escapeHtml(params.redirectUri)}</div>
  </main>
</body>
</html>`;
}

function validateAuthorizeRequest(params: {
  clientId: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
}): { error?: string; errorDescription?: string; client?: ReturnType<typeof getOAuthClient> } {
  if (!params.clientId) {
    return { error: 'invalid_request', errorDescription: 'Missing client_id' };
  }
  const client = getOAuthClient(params.clientId);
  if (!client) {
    return { error: 'invalid_client', errorDescription: 'Unknown client_id' };
  }
  if (!params.redirectUri || !isAllowedRedirectUri(params.redirectUri)) {
    return { error: 'invalid_redirect_uri', errorDescription: 'Redirect URI is not allowed' };
  }
  if (!client.redirectUris.includes(params.redirectUri)) {
    return {
      error: 'invalid_redirect_uri',
      errorDescription: 'redirect_uri does not match any registered URI for this client',
    };
  }
  if (params.responseType !== 'code') {
    return { error: 'unsupported_response_type', errorDescription: 'Only response_type=code is supported' };
  }
  if (!params.codeChallenge) {
    return { error: 'invalid_request', errorDescription: 'Missing code_challenge (PKCE required)' };
  }
  if (params.codeChallengeMethod !== 'S256') {
    return { error: 'invalid_request', errorDescription: 'Only code_challenge_method=S256 is supported' };
  }
  return { client };
}

export function createOAuthRouter(): Router {
  const router = express.Router();

  // Expose MCP & OAuth headers for browser/cloud MCP clients
  router.use((_req: Request, res: Response, next) => {
    res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
    next();
  });

  // Support both application/x-www-form-urlencoded (OAuth 2.1 standard) and application/json
  router.use(express.urlencoded({ extended: false }));
  router.use(express.json());

  // RFC 9728: OAuth 2.0 Protected Resource Metadata
  const protectedResourceHandler = (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res.json({
      resource: baseUrl,
      authorization_servers: [baseUrl],
      bearer_methods_supported: ['header'],
      scopes_supported: [...SUPPORTED_SCOPES],
    });
  };

  router.get('/.well-known/oauth-protected-resource', protectedResourceHandler);
  router.get('/.well-known/oauth-protected-resource/mcp', protectedResourceHandler);

  // RFC 8414: OAuth 2.0 Authorization Server Metadata
  router.get('/.well-known/oauth-authorization-server', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res.json({
      issuer: baseUrl,
      authorization_endpoint: `${baseUrl}/oauth/authorize`,
      token_endpoint: `${baseUrl}/oauth/token`,
      registration_endpoint: `${baseUrl}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post'],
      scopes_supported: [...SUPPORTED_SCOPES],
    });
  });

  // RFC 7591: Dynamic Client Registration
  router.post('/oauth/register', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawRedirectUris = body.redirect_uris;

    if (!Array.isArray(rawRedirectUris) || rawRedirectUris.length === 0) {
      res.status(400).json({
        error: 'invalid_redirect_uri',
        error_description: 'redirect_uris must be a non-empty array of valid URIs',
      });
      return;
    }

    const redirectUris = rawRedirectUris.map((u) => (typeof u === 'string' ? u.trim() : ''));
    for (const uri of redirectUris) {
      if (!uri || !isAllowedRedirectUri(uri)) {
        res.status(400).json({
          error: 'invalid_redirect_uri',
          error_description: `Redirect URI is not permitted by KILO allowlist: ${uri}`,
        });
        return;
      }
    }

    const requestedAuthMethod =
      typeof body.token_endpoint_auth_method === 'string' ? body.token_endpoint_auth_method : 'none';
    if (requestedAuthMethod !== 'none' && requestedAuthMethod !== 'client_secret_post') {
      res.status(400).json({
        error: 'invalid_client_metadata',
        error_description: 'token_endpoint_auth_method must be "none" or "client_secret_post"',
      });
      return;
    }

    const grantTypes = Array.isArray(body.grant_types)
      ? body.grant_types.map(String)
      : ['authorization_code', 'refresh_token'];
    const responseTypes = Array.isArray(body.response_types) ? body.response_types.map(String) : ['code'];
    const clientName = typeof body.client_name === 'string' ? body.client_name : 'AI Client';
    const scope = typeof body.scope === 'string' ? body.scope : undefined;

    const client = registerOAuthClient({
      clientName,
      redirectUris,
      grantTypes,
      responseTypes,
      tokenEndpointAuthMethod: requestedAuthMethod,
      scope,
    });

    const responsePayload: Record<string, unknown> = {
      client_id: client.clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: client.clientName,
      redirect_uris: client.redirectUris,
      grant_types: client.grantTypes,
      response_types: client.responseTypes,
      token_endpoint_auth_method: client.tokenEndpointAuthMethod,
      scope: client.scope,
    };

    if (client.clientSecret) {
      responsePayload.client_secret = client.clientSecret;
      responsePayload.client_secret_expires_at = 0;
    }

    res.status(201).json(responsePayload);
  });

  // GET /oauth/authorize — render mobile-friendly approval page
  router.get('/oauth/authorize', (req: Request, res: Response) => {
    const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : '';
    const redirectUri = typeof req.query.redirect_uri === 'string' ? req.query.redirect_uri : '';
    const responseType = typeof req.query.response_type === 'string' ? req.query.response_type : '';
    const codeChallenge = typeof req.query.code_challenge === 'string' ? req.query.code_challenge : '';
    const codeChallengeMethod =
      typeof req.query.code_challenge_method === 'string' ? req.query.code_challenge_method : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const scope = normalizeScope(typeof req.query.scope === 'string' ? req.query.scope : undefined);

    const validation = validateAuthorizeRequest({
      clientId,
      redirectUri,
      responseType,
      codeChallenge,
      codeChallengeMethod,
    });

    if (validation.error || !validation.client) {
      res.status(400).json({
        error: validation.error,
        error_description: validation.errorDescription,
      });
      return;
    }

    const requirePin = Boolean(process.env.KILO_PIN?.trim());
    const html = renderApprovalPage({
      clientId,
      clientName: validation.client.clientName,
      redirectUri,
      responseType,
      codeChallenge,
      codeChallengeMethod,
      state,
      scope,
      requirePin,
    });

    res.status(200).type('html').send(html);
  });

  // POST /oauth/authorize — handle approval or denial
  router.post('/oauth/authorize', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const clientId = typeof body.client_id === 'string' ? body.client_id : '';
    const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri : '';
    const responseType = typeof body.response_type === 'string' ? body.response_type : 'code';
    const codeChallenge = typeof body.code_challenge === 'string' ? body.code_challenge : '';
    const codeChallengeMethod =
      typeof body.code_challenge_method === 'string' ? body.code_challenge_method : '';
    const state = typeof body.state === 'string' ? body.state : '';
    const scope = normalizeScope(typeof body.scope === 'string' ? body.scope : undefined);
    const action = typeof body.action === 'string' ? body.action : 'approve';
    const pin = typeof body.pin === 'string' ? body.pin : '';

    const validation = validateAuthorizeRequest({
      clientId,
      redirectUri,
      responseType,
      codeChallenge,
      codeChallengeMethod,
    });

    if (validation.error || !validation.client) {
      res.status(400).json({
        error: validation.error,
        error_description: validation.errorDescription,
      });
      return;
    }

    const targetUrl = new URL(redirectUri);

    if (action === 'deny') {
      targetUrl.searchParams.set('error', 'access_denied');
      targetUrl.searchParams.set('error_description', 'User denied authorization');
      if (state) targetUrl.searchParams.set('state', state);
      res.redirect(302, targetUrl.toString());
      return;
    }

    const configuredPin = process.env.KILO_PIN?.trim();
    if (configuredPin && !timingSafeStringEqual(pin, configuredPin)) {
      const acceptsHtml = req.accepts(['html', 'json']) === 'html';
      if (acceptsHtml) {
        const html = renderApprovalPage({
          clientId,
          clientName: validation.client.clientName,
          redirectUri,
          responseType,
          codeChallenge,
          codeChallengeMethod,
          state,
          scope,
          requirePin: true,
          errorMessage: 'Incorrect PIN. Please check your KILO_PIN and try again.',
        });
        res.status(403).type('html').send(html);
        return;
      }
      res.status(403).json({
        error: 'access_denied',
        error_description: 'Invalid KILO_PIN',
      });
      return;
    }

    const authCode = createAuthCode({
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod,
      scope,
    });

    targetUrl.searchParams.set('code', authCode.code);
    if (state) {
      targetUrl.searchParams.set('state', state);
    }

    res.redirect(302, targetUrl.toString());
  });

  // POST /oauth/token — authorization_code (PKCE S256) and refresh_token grants
  router.post('/oauth/token', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const body = (req.body ?? {}) as Record<string, unknown>;
    const grantType = typeof body.grant_type === 'string' ? body.grant_type : '';
    const clientId = typeof body.client_id === 'string' ? body.client_id : '';
    const clientSecret = typeof body.client_secret === 'string' ? body.client_secret : '';

    if (grantType === 'authorization_code') {
      const code = typeof body.code === 'string' ? body.code : '';
      const redirectUri = typeof body.redirect_uri === 'string' ? body.redirect_uri : '';
      const codeVerifier = typeof body.code_verifier === 'string' ? body.code_verifier : '';

      if (!code || !redirectUri || !clientId || !codeVerifier) {
        res.status(400).json({
          error: 'invalid_request',
          error_description: 'Missing required parameters: code, redirect_uri, client_id, code_verifier',
        });
        return;
      }

      const client = getOAuthClient(clientId);
      if (!client) {
        res.status(401).json({
          error: 'invalid_client',
          error_description: 'Unknown client_id',
        });
        return;
      }

      if (client.tokenEndpointAuthMethod === 'client_secret_post') {
        if (!client.clientSecret || !timingSafeStringEqual(clientSecret, client.clientSecret)) {
          res.status(401).json({
            error: 'invalid_client',
            error_description: 'Invalid client_secret',
          });
          return;
        }
      }

      const authCode = consumeAuthCode(code);
      if (!authCode) {
        res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Authorization code is invalid, expired, or already used',
        });
        return;
      }

      if (authCode.clientId !== clientId || authCode.redirectUri !== redirectUri) {
        res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Authorization code does not match client_id or redirect_uri',
        });
        return;
      }

      if (authCode.codeChallengeMethod !== 'S256' || !verifyPkceS256(codeVerifier, authCode.codeChallenge)) {
        res.status(400).json({
          error: 'invalid_grant',
          error_description: 'PKCE code_verifier verification failed',
        });
        return;
      }

      const tokenPair = issueTokenPair(clientId, authCode.scope);
      res.status(200).json({
        access_token: tokenPair.accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: tokenPair.refreshToken,
        scope: tokenPair.scope,
      });
      return;
    }

    if (grantType === 'refresh_token') {
      const refreshToken = typeof body.refresh_token === 'string' ? body.refresh_token : '';
      if (!refreshToken) {
        res.status(400).json({
          error: 'invalid_request',
          error_description: 'Missing refresh_token',
        });
        return;
      }

      if (clientId) {
        const client = getOAuthClient(clientId);
        if (!client) {
          res.status(401).json({
            error: 'invalid_client',
            error_description: 'Unknown client_id',
          });
          return;
        }
        if (client.tokenEndpointAuthMethod === 'client_secret_post') {
          if (!client.clientSecret || !timingSafeStringEqual(clientSecret, client.clientSecret)) {
            res.status(401).json({
              error: 'invalid_client',
              error_description: 'Invalid client_secret',
            });
            return;
          }
        }
      }

      const rotated = rotateRefreshToken(refreshToken, clientId || undefined);
      if (!rotated) {
        res.status(400).json({
          error: 'invalid_grant',
          error_description: 'Refresh token is invalid, expired, or revoked',
        });
        return;
      }

      res.status(200).json({
        access_token: rotated.accessToken,
        token_type: 'Bearer',
        expires_in: ACCESS_TOKEN_TTL_SECONDS,
        refresh_token: rotated.refreshToken,
        scope: rotated.scope,
      });
      return;
    }

    res.status(400).json({
      error: 'unsupported_grant_type',
      error_description: 'Supported grant_types: authorization_code, refresh_token',
    });
  });

  // Settings UI endpoints to view and revoke connected AI clients
  router.get('/api/oauth/clients', (_req: Request, res: Response) => {
    const clients = listOAuthClients();
    res.json({ clients });
  });

  router.delete('/api/oauth/clients/:clientId', (req: Request, res: Response) => {
    const clientId = String(req.params.clientId || '');
    const deleted = deleteOAuthClient(clientId);
    if (!deleted) {
      res.status(404).json({ error: 'OAuth client not found' });
      return;
    }
    res.json({ deleted: true, clientId });
  });

  // Personal API Keys for Bearer-token MCP clients (Cursor, Claude Code, VS Code, scripts)
  router.get('/api/mcp/keys', (_req: Request, res: Response) => {
    const keys = listApiKeys();
    res.json({ keys });
  });

  router.post('/api/mcp/keys', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Key name is required' });
      return;
    }
    const created = createApiKey(name);
    res.status(201).json(created);
  });

  router.delete('/api/mcp/keys/:id', (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const revoked = revokeApiKey(id);
    if (!revoked) {
      res.status(404).json({ error: 'API key not found' });
      return;
    }
    res.json({ deleted: true, id });
  });

  return router;
}

export const oauthRouter = createOAuthRouter();
