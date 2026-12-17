# Stage 1: Build mobile PWA frontend (React + Vite + Tailwind)
FROM node:22-slim AS client-builder

WORKDIR /app/client

COPY client/package.json client/package-lock.json* ./
RUN npm ci

COPY client/ ./
RUN npm run build

# Stage 2: Build TypeScript + Express + SQLite backend
FROM node:22-slim AS server-builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app/server

COPY server/package.json server/package-lock.json* ./
RUN npm ci

COPY server/ ./
RUN npm run build && npm prune --omit=dev

# Stage 3: Production runtime serving PWA + REST API + /mcp + /oauth
FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3001
ENV DATABASE_PATH=/data/kilo.db

RUN mkdir -p /data

COPY --from=server-builder /app/server/package.json /app/server/package.json
COPY --from=server-builder /app/server/node_modules /app/server/node_modules
COPY --from=server-builder /app/server/dist /app/server/dist
COPY --from=client-builder /app/client/dist /app/client/dist

EXPOSE 3001
VOLUME ["/data"]

WORKDIR /app/server

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/index.js"]
