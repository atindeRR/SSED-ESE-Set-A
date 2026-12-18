# Bookstore API - small production image (Node 20 on Alpine)
FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

# Dependency layer first for better build caching (no lockfile in the starter)
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY src ./src

# Run as the unprivileged "node" user
USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1

CMD ["node", "src/server.js"]
