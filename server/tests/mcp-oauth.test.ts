import crypto from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { closeDb, initDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';
import { createOAuthRouter } from '../src/oauth/router.js';
import { createMcpRouter } from '../src/mcp/router.js';

function createPkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier, 'utf8').digest('base64url');
  return { codeVerifier, codeChallenge };
}

describe('OAuth 2.1 + Streamable HTTP MCP Server (Google Gemini compliance)', () => {
  const app = createApp({
    oauthRouter: createOAuthRouter(),
    mcpRouter: createMcpRouter(),
  });

  beforeAll(() => {
    initDb(':memory:', { seed: true });
  });

  beforeEach(() => {
    delete process.env.KILO_PIN;
    delete process.env.MCP_AUTH_DISABLED;
    delete process.env.OAUTH_ALLOWED_REDIRECT_PREFIXES;
    delete process.env.PUBLIC_BASE_URL;
  });

  afterAll(() => {
    closeDb();
  });

  it('serves RFC 9728 protected resource & RFC 8414 authorization server metadata', async () => {
    const prRes = await request(app)
      .get('/.well-known/oauth-protected-resource')
      .set('Host', 'kilo.example.com')
      .set('X-Forwarded-Proto', 'https')
      .expect(200);
    expect(prRes.body.resource).toBe('https://kilo.example.com');
    expect(prRes.body.authorization_servers).toEqual(['https://kilo.example.com']);
    expect(prRes.body.bearer_methods_supported).toEqual(['header']);
    expect(prRes.body.scopes_supported).toEqual(['workouts:read', 'workouts:write']);

    const asRes = await request(app)
      .get('/.well-known/oauth-authorization-server')
      .set('Host', 'kilo.example.com')
      .set('X-Forwarded-Proto', 'https')
      .expect(200);
    expect(asRes.body.issuer).toBe('https://kilo.example.com');
    expect(asRes.body.authorization_endpoint).toBe('https://kilo.example.com/oauth/authorize');
    expect(asRes.body.token_endpoint).toBe('https://kilo.example.com/oauth/token');
    expect(asRes.body.registration_endpoint).toBe('https://kilo.example.com/oauth/register');
    expect(asRes.body.response_types_supported).toEqual(['code']);
    expect(asRes.body.grant_types_supported).toEqual(['authorization_code', 'refresh_token']);
    expect(asRes.body.code_challenge_methods_supported).toEqual(['S256']);
    expect(asRes.body.token_endpoint_auth_methods_supported).toEqual(['none', 'client_secret_post']);
    expect(asRes.headers['access-control-expose-headers']).toContain('WWW-Authenticate');
    expect(asRes.headers['access-control-expose-headers']).toContain('Mcp-Session-Id');

    // Path-scoped RFC 9728 metadata for Claude & newer MCP clients
    const scopedRes = await request(app)
      .get('/.well-known/oauth-protected-resource/mcp')
      .set('Host', 'kilo.example.com')
      .set('X-Forwarded-Proto', 'https')
      .expect(200);
    expect(scopedRes.body).toEqual(prRes.body);
  });

  it('supports universal redirect URIs (Gemini, Claude, ChatGPT, Cursor) while rejecting unsafe schemes', async () => {
    const validClients = [
      { name: 'Google Gemini', uri: 'https://oauth-redirect.googleusercontent.com/r/test' },
      { name: 'Claude', uri: 'https://claude.ai/api/mcp/auth_callback' },
      { name: 'ChatGPT', uri: 'https://chatgpt.com/connector_platform_oauth_redirect' },
      { name: 'Cursor', uri: 'cursor://callback' },
    ];

    for (const c of validClients) {
      const res = await request(app)
        .post('/oauth/register')
        .send({ client_name: c.name, redirect_uris: [c.uri] })
        .expect(201);
      expect(res.body.client_id).toMatch(/^oh_client_/);
      expect(res.body.redirect_uris).toEqual([c.uri]);
    }

    // Reject insecure non-localhost http:// and javascript: schemes
    for (const badUri of ['http://evil.example.com/cb', 'javascript:alert(1)', 'data:text/html,hi']) {
      const res = await request(app)
        .post('/oauth/register')
        .send({ client_name: 'Unsafe Client', redirect_uris: [badUri] })
        .expect(400);
      expect(res.body.error).toBe('invalid_redirect_uri');
    }

    // Strict lockdown mode when OAUTH_ALLOWED_REDIRECT_PREFIXES is explicitly set
    process.env.OAUTH_ALLOWED_REDIRECT_PREFIXES = 'https://claude.ai/api/mcp/';
    await request(app)
      .post('/oauth/register')
      .send({ client_name: 'Claude Allowed', redirect_uris: ['https://claude.ai/api/mcp/auth_callback'] })
      .expect(201);

    const blockedRes = await request(app)
      .post('/oauth/register')
      .send({ client_name: 'Unlisted HTTPS', redirect_uris: ['https://other.example.com/cb'] })
      .expect(400);
    expect(blockedRes.body.error).toBe('invalid_redirect_uri');
  });

  it('returns 401 with WWW-Authenticate resource_metadata when calling /mcp without Bearer token', async () => {
    const res = await request(app)
      .post('/mcp')
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'gemini-test', version: '1.0.0' },
        },
      })
      .expect(401);

    const wwwAuth = res.headers['www-authenticate'];
    expect(wwwAuth).toBeDefined();
    expect(wwwAuth).toMatch(/^Bearer resource_metadata="http:\/\/.+\/\.well-known\/oauth-protected-resource"$/);
    expect(res.headers['access-control-expose-headers']).toContain('WWW-Authenticate');
    expect(res.headers['access-control-expose-headers']).toContain('Mcp-Session-Id');
  });

  it('supports Personal API Keys (kilo_...) for Bearer auth on /mcp and immediate revocation', async () => {
    const createRes = await request(app)
      .post('/api/mcp/keys')
      .send({ name: 'Cursor IDE' })
      .expect(201);

    const apiKeyToken = createRes.body.token as string;
    const keyId = createRes.body.key.id as string;
    expect(apiKeyToken).toMatch(/^kilo_[a-f0-9]{32}$/);
    expect(createRes.body.key.name).toBe('Cursor IDE');
    expect(createRes.body.key.keyPrefix).toMatch(/^kilo_[a-f0-9]{4}\.\.\.$/);

    // Call /mcp tools/list using Personal API Key
    const listRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${apiKeyToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/list',
        params: {},
      })
      .expect(200);

    expect(listRes.body.result?.tools?.length).toBeGreaterThanOrEqual(14);

    // Call /mcp tools/call using Personal API Key
    const statsRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${apiKeyToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: {
          name: 'get_workout_stats',
          arguments: { days: 30 },
        },
      })
      .expect(200);

    const statsPayload = JSON.parse(statsRes.body.result.content[0].text);
    expect(statsPayload.days).toBe(30);

    // List keys and verify lastUsedAt was recorded
    const keysRes = await request(app).get('/api/mcp/keys').expect(200);
    const listed = keysRes.body.keys.find((k: { id: string }) => k.id === keyId);
    expect(listed).toBeDefined();
    expect(listed.lastUsedAt).toBeTruthy();

    // Revoke key -> immediately rejected with 401 on /mcp
    await request(app).delete(`/api/mcp/keys/${keyId}`).expect(200);

    const revokedRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${apiKeyToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/list',
        params: {},
      })
      .expect(401);

    expect(revokedRes.headers['www-authenticate']).toContain('resource_metadata=');
  });

  it('enforces KILO_PIN when configured on /oauth/authorize', async () => {
    process.env.KILO_PIN = '4242';
    const redirectUri = 'https://oauth-redirect.googleusercontent.com/r/pin-test';

    const regRes = await request(app)
      .post('/oauth/register')
      .send({
        client_name: 'Google Gemini PIN Test',
        redirect_uris: [redirectUri],
      })
      .expect(201);

    const { codeChallenge } = createPkcePair();

    // Missing/wrong PIN fails with 403
    await request(app)
      .post('/oauth/authorize')
      .type('form')
      .send({
        client_id: regRes.body.client_id,
        redirect_uri: redirectUri,
        response_type: 'code',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state: 'pin-state',
        action: 'approve',
        pin: '9999',
      })
      .expect(403);

    // Correct PIN succeeds with 302 redirect containing code
    const okRes = await request(app)
      .post('/oauth/authorize')
      .type('form')
      .send({
        client_id: regRes.body.client_id,
        redirect_uri: redirectUri,
        response_type: 'code',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state: 'pin-state',
        action: 'approve',
        pin: '4242',
      })
      .expect(302);

    const location = new URL(okRes.headers.location);
    expect(location.searchParams.get('code')).toBeTruthy();
    expect(location.searchParams.get('state')).toBe('pin-state');
  });

  it('completes full Gemini OAuth 2.1 + PKCE S256 + Streamable HTTP MCP flow end-to-end', async () => {
    const redirectUri = 'https://oauth-redirect.googleusercontent.com/r/test';

    // 1. Discover metadata
    const asRes = await request(app).get('/.well-known/oauth-authorization-server').expect(200);
    expect(asRes.body.registration_endpoint).toContain('/oauth/register');

    // 2. Dynamic Client Registration
    const regRes = await request(app)
      .post('/oauth/register')
      .send({
        client_name: 'Google Gemini',
        redirect_uris: [redirectUri],
        token_endpoint_auth_method: 'none',
      })
      .expect(201);

    const clientId = regRes.body.client_id as string;
    expect(clientId).toMatch(/^oh_client_/);

    // 3. Render GET /oauth/authorize approval page
    const { codeVerifier, codeChallenge } = createPkcePair();
    const state = 'gemini_state_123';

    const pageRes = await request(app)
      .get('/oauth/authorize')
      .query({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state,
        scope: 'workouts:read workouts:write',
      })
      .expect(200);
    expect(pageRes.text).toContain('Connect Google Gemini to KILO');

    // 4. POST /oauth/authorize approval
    const authRes = await request(app)
      .post('/oauth/authorize')
      .type('form')
      .send({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state,
        scope: 'workouts:read workouts:write',
        action: 'approve',
      })
      .expect(302);

    const redirectLocation = new URL(authRes.headers.location);
    expect(redirectLocation.origin + redirectLocation.pathname).toBe(redirectUri);
    expect(redirectLocation.searchParams.get('state')).toBe(state);
    const authCode = redirectLocation.searchParams.get('code');
    expect(authCode).toBeTruthy();

    // 5. Reject wrong PKCE verifier (consumes/rejects invalid attempt — test with fresh code first)
    const badPkceAuthRes = await request(app)
      .post('/oauth/authorize')
      .type('form')
      .send({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        state: 'bad-pkce',
        action: 'approve',
      })
      .expect(302);
    const badPkceCode = new URL(badPkceAuthRes.headers.location).searchParams.get('code')!;

    await request(app)
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'authorization_code',
        code: badPkceCode,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: 'wrong-verifier-value',
      })
      .expect(400);

    // 6. Exchange auth code + valid PKCE verifier for Bearer token
    const tokenRes = await request(app)
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'authorization_code',
        code: authCode!,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: codeVerifier,
      })
      .expect(200);

    const accessToken = tokenRes.body.access_token as string;
    const refreshToken = tokenRes.body.refresh_token as string;
    expect(accessToken).toMatch(/^oh_at_/);
    expect(refreshToken).toMatch(/^oh_rt_/);
    expect(tokenRes.body.token_type).toBe('Bearer');
    expect(tokenRes.body.expires_in).toBe(3600);

    // Single-use auth code cannot be reused
    await request(app)
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'authorization_code',
        code: authCode!,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: codeVerifier,
      })
      .expect(400);

    // 7. MCP initialize
    const initRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'google-gemini', version: '1.0.0' },
        },
      })
      .expect(200);

    expect(initRes.body.result?.serverInfo?.name).toBe('kilo');

    // 8. MCP tools/list
    const listRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/list',
        params: {},
      })
      .expect(200);

    const toolNames = (listRes.body.result?.tools ?? []).map((t: { name: string }) => t.name);
    expect(toolNames).toEqual(
      expect.arrayContaining([
        'get_recent_workouts',
        'get_workout',
        'log_workout',
        'update_workout',
        'delete_workout',
        'get_routines',
        'create_routine',
        'update_routine',
        'delete_routine',
        'search_exercises',
        'create_custom_exercise',
        'get_exercise_history',
        'get_personal_records',
        'get_workout_stats',
      ])
    );

    // 9. MCP tools/call -> log_workout
    const logRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'log_workout',
          arguments: {
            title: 'Gemini Push Session',
            description: 'Logged via Gemini MCP',
            exercises: [
              {
                exerciseName: 'Bench Press (Barbell)',
                sets: [
                  { setType: 'warmup', weightKg: 60, reps: 10 },
                  { setType: 'normal', weightKg: 100, reps: 5, rpe: 8.5 },
                ],
              },
            ],
          },
        },
      })
      .expect(200);

    const loggedWorkout = JSON.parse(logRes.body.result.content[0].text);
    expect(loggedWorkout.title).toBe('Gemini Push Session');
    expect(loggedWorkout.exercises).toHaveLength(1);
    expect(loggedWorkout.exercises[0].sets).toHaveLength(2);

    // 10. MCP tools/call -> get_recent_workouts
    const recentRes = await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'get_recent_workouts',
          arguments: { limit: 5 },
        },
      })
      .expect(200);

    const recentPayload = JSON.parse(recentRes.body.result.content[0].text);
    expect(recentPayload.count).toBeGreaterThanOrEqual(1);
    expect(recentPayload.workouts[0].title).toBe('Gemini Push Session');

    // 11. Refresh token grant rotates tokens
    const refreshRes = await request(app)
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: clientId,
      })
      .expect(200);

    const newAccessToken = refreshRes.body.access_token as string;
    expect(newAccessToken).toMatch(/^oh_at_/);
    expect(newAccessToken).not.toBe(accessToken);

    // 12. Settings API lists & revokes connected OAuth client
    const clientsRes = await request(app).get('/api/oauth/clients').expect(200);
    expect(clientsRes.body.clients.some((c: { clientId: string }) => c.clientId === clientId)).toBe(true);

    await request(app).delete(`/api/oauth/clients/${clientId}`).expect(200);

    // Revoked token is rejected with 401
    await request(app)
      .post('/mcp')
      .set('Authorization', `Bearer ${newAccessToken}`)
      .set('Accept', 'application/json, text/event-stream')
      .send({
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/list',
        params: {},
      })
      .expect(401);
  });
});
