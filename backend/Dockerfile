# ---- Bookstore API (Node.js / Express) ----
# Small Alpine base, production dependencies only, runs as non-root user.
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install dependencies first so this layer is cached when only source code changes
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

# Copy application source
COPY src ./src

# Do not run as root
USER node

EXPOSE 3000

# Container-level health check (Kubernetes uses its own probes on /health)
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

# DATABASE_URL and PORT are supplied as environment variables at runtime
CMD ["node", "src/server.js"]
