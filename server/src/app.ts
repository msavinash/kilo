import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express, type NextFunction, type Request, type Response, type Router } from 'express';
import cors from 'cors';
import { createApiRouter } from './routes/api.js';
import { createOAuthRouter } from './oauth/router.js';
import { createMcpRouter } from './mcp/router.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AppOptions {
  oauthRouter?: Router;
  mcpRouter?: Router;
  staticDir?: string;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(express.text({ type: ['text/csv', 'text/plain'], limit: '10mb' }));

  // OAuth 2.1 discovery, DCR, authorize, token, and /api/oauth/clients
  const oauthRouter = options.oauthRouter ?? createOAuthRouter();
  app.use(oauthRouter);

  // Streamable HTTP MCP server (/mcp)
  const mcpRouter = options.mcpRouter ?? createMcpRouter();
  app.use(mcpRouter);

  // Core REST API
  app.use('/api', createApiRouter());

  // Serve built mobile PWA in production if client/dist exists
  const defaultStaticDir = path.resolve(__dirname, '..', '..', 'client', 'dist');
  const staticDir = options.staticDir ?? defaultStaticDir;

  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get(/^\/(?!api(?:\/|$)|mcp(?:\/|$)|oauth(?:\/|$)|\.well-known(?:\/|$)).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: message });
  });

  return app;
}
