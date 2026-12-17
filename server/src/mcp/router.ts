import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { SUPPORTED_SCOPES, getBaseUrl, verifyAccessToken, verifyApiKey } from '../oauth/store.js';
import { createKiloMcpServer } from './tools.js';

interface AuthenticatedRequest extends Request {
  auth?: AuthInfo;
}

function mcpAuthMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (process.env.MCP_AUTH_DISABLED === 'true') {
    next();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const resourceMetadataUrl = `${baseUrl}/.well-known/oauth-protected-resource`;
  const wwwAuthHeader = `Bearer resource_metadata="${resourceMetadataUrl}"`;

  const authHeader = req.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.setHeader('WWW-Authenticate', wwwAuthHeader);
    res.status(401).json({
      error: 'unauthorized',
      error_description: 'Missing or invalid Authorization Bearer token',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();

  // 1. Check OAuth 2.1 access token
  const oauthRecord = verifyAccessToken(token);
  if (oauthRecord) {
    req.auth = {
      token: oauthRecord.accessToken,
      clientId: oauthRecord.clientId,
      scopes: oauthRecord.scope.split(/\s+/).filter(Boolean),
      expiresAt: oauthRecord.expiresAt,
    };
    next();
    return;
  }

  // 2. Check Personal API Key (kilo_...)
  const apiKeyRecord = verifyApiKey(token);
  if (apiKeyRecord) {
    req.auth = {
      token,
      clientId: apiKeyRecord.id,
      scopes: [...SUPPORTED_SCOPES],
    };
    next();
    return;
  }

  res.setHeader('WWW-Authenticate', wwwAuthHeader);
  res.status(401).json({
    error: 'invalid_token',
    error_description: 'Access token or API key is invalid, expired, or revoked',
  });
}

export function createMcpRouter(): Router {
  const router = express.Router();

  router.use('/mcp', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
    next();
  });

  router.post('/mcp', mcpAuthMiddleware, async (req: AuthenticatedRequest, res: Response) => {
    const server = createKiloMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : 'Internal MCP server error',
          },
          id: null,
        });
      }
    }
  });

  router.get('/mcp', mcpAuthMiddleware, (_req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Allow', 'POST, DELETE');
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Method not allowed in stateless Streamable HTTP mode. Use POST /mcp.',
      },
      id: null,
    });
  });

  router.delete('/mcp', mcpAuthMiddleware, (_req: AuthenticatedRequest, res: Response) => {
    res.status(200).json({ status: 'closed' });
  });

  return router;
}

export const mcpRouter = createMcpRouter();
